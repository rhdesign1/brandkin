"use client";

import { readingSnapshot } from "@/lib/welcome/reading";
import { useSyncExternalStore } from "react";
import type { AdSource } from "@/lib/ad-drag";
import { isOrder, isQuestion, readChange, readType } from "@/lib/ask/order";
import { ask, attachmentOf, change, id, load, newChat, openAsk, post, retry, set, type AskAttachment, type AskChat, type AskMessage, type AskOffer, type AskRun, type RunMessage } from "@/lib/ask/store";
import type { AskPlan } from "@/lib/ask/types";
import { applyBuild, beginRunIn, canvasSlots, currentSession, endRun, openSession, recentSets, setEditing, setOnboarding, slotsById, type CanvasSlot } from "@/lib/generate/canvas-store";
import { DEFAULTS_EVENT, readDefaults, type GenerationDefaults } from "@/lib/generate/defaults";
import { readLines } from "@/lib/generate/read-lines";
import type { BuildEvent } from "@/lib/generate/run";
import { changeOf, hasSource, sourceOf } from "@/lib/generate/run-source";
import { keepKit, storedKit } from "@/lib/generate/stored-kit";
import { readTightness } from "@/lib/generate/structure";
import { formatById, type BrandKit, type GeneratedVariant, type Platform } from "@/lib/generate/types";
import type { Lean } from "@/lib/radar/category";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

/**
 * Ads made in Ask Adkin. A run is a message in the chat and its ads live in the canvas store, both outside the page,
 * so the person can go on through the app while they are made. One run at a time; the next ones wait in line.
 */
type Job = { chat: string; message: string };

const COUNT = 4;
let running: Job | null = null;
let queue: Job[] = [];
/** Waits until the brand is filled in; saving it starts the run. */
let needsBrand: Job | null = null;
/** Runs whose ads to build on are being looked up. */
const offering = new Set<string>();
/** Each look brings other ads. */
let looks = 0;

/* ── Size, goal and type ── */

export const ALL_FORMATS = "all";
export const FORMATS = [
  { value: "meta-1-1", label: "Meta 1:1", shapes: [[1, 1]] },
  { value: "meta-4-5", label: "Meta 4:5", shapes: [[4, 5]] },
  { value: "meta-9-16", label: "Meta 9:16", shapes: [[9, 16]] },
  { value: "li-1-2-1", label: "LinkedIn 1.2:1", shapes: [[1.2, 1]] },
  { value: "li-1-1", label: "LinkedIn 1:1", shapes: [[1, 1]] },
  { value: ALL_FORMATS, label: "All sizes", shapes: [[1, 1], [4, 5], [9, 16]] },
] satisfies { value: string; label: string; shapes: [number, number][] }[];

/** "All sizes" means one ad in each shape. LinkedIn 1:1 is left out, being the same square as Meta 1:1. */
export const EVERY_SHAPE = ["meta-1-1", "meta-4-5", "meta-9-16", "li-1-2-1"];

export type RunSetup = { format: string; goal: string | null; archetypeNo: number | null };

const FIRST_SETUP: RunSetup = { format: "meta-1-1", goal: null, archetypeNo: null };
let setup: RunSetup | null = null;
const setupListeners = new Set<() => void>();

function formatFor(platforms: Platform[]): string {
  if (platforms.includes("Meta") && platforms.includes("LinkedIn")) return ALL_FORMATS;
  return platforms.includes("LinkedIn") ? "li-1-2-1" : "meta-1-1";
}

const fromDefaults = (next: GenerationDefaults): RunSetup => ({ format: formatFor(next.platforms), goal: next.goal, archetypeNo: next.archetypeNo });

/** Starts from the defaults chosen in Settings. */
export function runSetup(): RunSetup {
  setup ??= fromDefaults(readDefaults());
  return setup;
}

export function setRunSetup(patch: Partial<RunSetup>) {
  setup = { ...runSetup(), ...patch };
  setupListeners.forEach((listener) => listener());
}

export function useRunSetup(): RunSetup {
  return useSyncExternalStore((listener) => {
    const follow = () => setRunSetup(fromDefaults(readDefaults()));
    const elsewhere = (event: StorageEvent) => { if (event.key === "brandkin.defaults") follow(); };
    setupListeners.add(listener);
    window.addEventListener(DEFAULTS_EVENT, follow);
    window.addEventListener("storage", elsewhere);
    return () => {
      setupListeners.delete(listener);
      window.removeEventListener(DEFAULTS_EVENT, follow);
      window.removeEventListener("storage", elsewhere);
    };
  }, runSetup, () => FIRST_SETUP);
}

/* ── The run itself ── */

const messageOf = ({ chat, message }: Job): RunMessage | null => {
  const found = load().chats.find((item) => item.id === chat)?.messages.find((item) => item.id === message);
  return found?.role === "run" ? found : null;
};

function patch(job: Job, next: Partial<RunMessage>) {
  change(job.chat, (chat) => ({ ...chat, messages: chat.messages.map((item) => item.id === job.message && item.role === "run" ? { ...item, ...next } : item) }));
}

/** Is it being made or waiting in line here? A run left behind by a reload, or one in another tab, is not. */
export function isLive(message: string): boolean {
  return running?.message === message || offering.has(message) || queue.some((job) => job.message === message);
}

function begin(job: Job) {
  const run = messageOf(job)?.run;
  if (run && !hasSource(run)) {
    patch(job, { state: "type", text: "" });
    return;
  }
  if (!storedKit()) {
    needsBrand = job;
    patch(job, { state: "waiting" });
    // While the person's site is still being read the ads wait for it; nothing is there to set up yet.
    if (!readingSnapshot().busy) setOnboarding(true);
    return;
  }
  if (run && needsPick(run)) {
    void offer(job);
    return;
  }
  if (running) {
    queue = [...queue, job];
    patch(job, { state: "queued" });
    return;
  }
  void build(job);
}

/** A type with no ad to follow. A change to ads already made has its start. */
function needsPick(run: AskRun): boolean {
  return run.archetypeNo != null && !run.picked && !run.from?.length && !run.layouts?.length && !run.direction;
}

/** Looks up the ads this type may build on. When that fails the run starts on the ones the server picks, as it always could. */
async function offer(job: Job, keep = false) {
  const { run, offer: before } = messageOf(job) ?? {};
  if (!run || offering.has(job.message)) return;
  offering.add(job.message);
  patch(job, { state: "pick", text: "", offer: keep ? before : undefined, note: pickNote(run.archetypeNo ?? 1) });
  const picked = runSetup();
  let found: Omit<AskOffer, "chosen"> | null = null;
  try {
    const response = await fetch("/api/generate/options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief: run.brief, archetypeNo: run.archetypeNo, goal: picked.goal, formatId: picked.format === ALL_FORMATS ? EVERY_SHAPE[0] : picked.format, seed: `${job.message}:${looks += 1}`, kit: storedKit(), lean: run.lean }),
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) found = (await response.json()) as Omit<AskOffer, "chosen">;
  } catch {
    // The run goes on without the choice.
  }
  offering.delete(job.message);
  if (!messageOf(job)) return;
  if (!found?.refs?.length) {
    patch(job, { note: typeNote(run.archetypeNo ?? 1), run: { ...run, picked: true } });
    begin(job);
    return;
  }
  patch(job, { offer: { ...found, chosen: found.refs.slice(0, COUNT).map((ref) => ref.id) } });
}

/** Takes an ad of the offer in or out. A fifth one takes the place of the one chosen longest ago. */
export function pickRef(chat: string, message: string, ref: string) {
  const job = { chat, message };
  const found = messageOf(job)?.offer;
  if (!found) return;
  const chosen = found.chosen.includes(ref) ? found.chosen.filter((item) => item !== ref) : [...found.chosen, ref].slice(-COUNT);
  patch(job, { offer: { ...found, chosen } });
}

export function pickTightness(chat: string, message: string, tightness: AskRun["tightness"]) {
  const job = { chat, message };
  const run = messageOf(job)?.run;
  if (run) patch(job, { run: { ...run, tightness } });
}

/** Fit in with the category or stand out: the ads on offer change with it. */
export function pickLean(chat: string, message: string, lean: Lean | null) {
  const job = { chat, message };
  const run = messageOf(job)?.run;
  if (!run || isLive(message) || (run.lean ?? null) === lean) return;
  patch(job, { run: { ...run, lean: lean ?? undefined } });
  void offer(job, true);
}

/** Other ads of the same type. */
export function offerAgain(chat: string, message: string) {
  void offer({ chat, message });
}

/** Makes the ads on the ones that are chosen. */
export function makePicked(chat: string, message: string) {
  const job = { chat, message };
  const found = messageOf(job);
  if (!found?.offer?.chosen.length || isLive(message)) return;
  const { refs, chosen } = found.offer;
  patch(job, {
    offer: undefined,
    note: typeNote(found.run.archetypeNo ?? 1),
    refs: refs.filter((ref) => chosen.includes(ref.id)).map(({ id: ref, company, thumb, href }) => ({ id: ref, company, thumb, ...(href ? { href } : {}) })),
    // In the order they are shown, whatever order they were clicked in.
    run: { ...found.run, picked: true, from: refs.map((ref) => ref.id).filter((ref) => chosen.includes(ref)) },
  });
  begin(job);
}

function start(run: AskRun, note: string, say: { text: string; attached?: AskAttachment[] } | null, chat?: string) {
  const message: RunMessage = { id: id(), role: "run", state: "queued", note, text: "", run, set: null, ads: [], refs: [] };
  const said: AskMessage[] = say ? [{ id: id(), role: "user", text: say.text, attached: say.attached ?? [] }] : [];
  if (chat && load().chats.some((item) => item.id === chat)) {
    change(chat, (open) => ({ ...open, at: Date.now(), messages: [...open.messages, ...said, message] }));
    begin({ chat, message: message.id });
    return;
  }
  begin({ chat: post([...said, message], run.title), message: message.id });
}

/** On the Generated page the address follows the set on the canvas, so a reload comes back to it. */
function pointAt(setId: string) {
  if (window.location.pathname === "/generated") window.history.replaceState(null, "", `/generated?s=${setId}`);
}

type Checked = { variant: GeneratedVariant; passed: boolean; safe: boolean; score: number | null; missingFonts: string[]; noLogo?: boolean };

/** The last check of a finished ad, and its one repair. The words were checked as they were written, so when the check cannot run the ad is shown. */
async function checked(variant: GeneratedVariant, brief: string): Promise<Checked> {
  try {
    const response = await fetch("/api/generate/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variant, brief, kit: storedKit() }),
      signal: AbortSignal.timeout(125_000),
    });
    if (!response.ok) throw new Error(`The check answered ${response.status}`);
    const found = (await response.json()) as Checked;
    return { ...found, variant: { ...variant, ...found.variant, id: variant.id, generationId: variant.generationId, logId: variant.logId, format: variant.format } };
  } catch (error) {
    console.warn("[check] not done, the ad is shown as it was made:", error instanceof Error ? error.message : error);
    return { variant, passed: true, safe: true, score: null, missingFonts: [] };
  }
}

const COUNTED = ["No", "One", "Two", "Three", "Four"];

type StreamLine = BuildEvent & { error?: string; references?: RunMessage["refs"]; house?: boolean };

async function build(job: Job) {
  const message = messageOf(job);
  const kit = storedKit();
  if (!message || !kit) {
    next();
    return;
  }
  running = job;
  const { run } = message;
  const picked = runSetup();
  const formatIds = picked.format === ALL_FORMATS ? EVERY_SHAPE : [picked.format];
  const { set: setId, ids } = beginRunIn(run.into, run.title, COUNT, formatById(formatIds[0]));
  pointAt(setId);
  set({ running: true, ready: false });
  patch(job, { state: "building", set: setId, ads: ids, text: "", refs: [] });
  let failed = "";
  let samples = 0;
  const checks: Promise<void>[] = [];
  /** Ads that did not pass. They stay out of sight. */
  const held: { event: BuildEvent; found: Checked }[] = [];
  const fonts = new Set<string>();
  let noLogo = false;
  const show = (event: BuildEvent, variant: GeneratedVariant) => {
    applyBuild(ids[event.index], { ...event, variant });
    if (variant.providers.copy === "mock") samples += 1;
  };
  const inspect = async (event: BuildEvent, variant: GeneratedVariant) => {
    const found = await checked(variant, run.brief);
    found.missingFonts.forEach((font) => fonts.add(font));
    noLogo ||= Boolean(found.noLogo);
    if (found.passed) show(event, found.variant);
    else held.push({ event, found });
  };
  try {
    const response = await fetch("/api/generate/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brief: run.brief,
        kit,
        // Every ad is made in all of these sizes.
        formatIds,
        request: { goal: picked.goal, archetypeNo: run.archetypeNo },
        from: run.from,
        tightness: run.tightness,
        layouts: run.layouts,
        messages: run.messages,
        direction: run.direction,
        lean: run.lean,
      }),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || "The ads could not be made just now. Try again.");
    }
    // The steps play one after another, even when several arrive at once.
    const events: BuildEvent[] = [];
    let playing = false;
    const play = async () => {
      if (playing) return;
      playing = true;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      while (events.length) {
        const event = events.shift();
        if (!event || !ids[event.index]) continue;
        if (event.phase === "done" && event.variant) checks.push(inspect(event, event.variant));
        else applyBuild(ids[event.index], event);
        if (!still && events.length) await new Promise((resolve) => setTimeout(resolve, event.phase === "headline" ? 36 : 180));
      }
      playing = false;
    };
    await readLines(response, (line) => {
      const event = JSON.parse(line) as StreamLine;
      if (event.error) throw new Error(event.error);
      if (event.references?.length) patch(job, { refs: event.references });
      else if (event.house) patch(job, { house: true });
      else if (event.phase) {
        events.push(event);
        void play();
      }
    });
    while (playing || events.length) await new Promise((resolve) => setTimeout(resolve, 40));
  } catch (caught) {
    failed = caught instanceof TypeError ? "The connection was lost. Try again." : caught instanceof Error ? caught.message : "The ads could not be made just now. Try again.";
  }
  await Promise.all(checks);
  // None passed: the best of those without a fault is shown, and said to be just that.
  const spare = checks.length && held.length === checks.length ? held.filter(({ found }) => found.safe).sort((a, b) => (b.found.score ?? 0) - (a.found.score ?? 0))[0] : undefined;
  if (spare) show(spare.event, spare.found.variant);
  const made = slotsById(ids).filter((slot) => slot.state === "ready").map((slot) => slot.id);
  endRun(setId, ids);
  running = null;
  set({ running: false, ready: !load().open && made.length > 0 });
  patch(job, made.length
    ? { state: "done", ads: made, fonts: [...fonts], noLogo, text: [
      made.length === COUNT ? "" : spare ? "None of the four ads passed the check. This is the best of them." : held.length === COUNT - made.length ? `${COUNTED[made.length]} of four ads ${made.length === 1 ? "is" : "are"} ready. The rest did not pass the check, so they are not shown.` : `${COUNTED[made.length]} of four ads ${made.length === 1 ? "is" : "are"} ready. ${failed || "The rest did not finish."}`,
      samples === made.length ? "The copy model did not answer, so these use lines from your brand. Try again in a while for new ones." : "",
    ].filter(Boolean).join(" ") }
    : { state: "failed", ads: [], set: null, text: failed || (held.length ? "None of the four ads passed the check, so none is shown. Try again, or choose other ads to build on." : "Nothing came back this time. Try again in a moment.") });
  next();
}

function next() {
  const [job, ...rest] = queue;
  if (!job || running) return;
  queue = rest;
  begin(job);
}

/** Runs it again: one that failed, was cut short by a reload, or waited for the brand. */
export function runAgain(chat: string, message: string) {
  if (!isLive(message)) begin({ chat, message });
}

export function leaveQueue(chat: string, message: string) {
  queue = queue.filter((job) => job.message !== message);
  patch({ chat, message }, { state: "failed", text: "Taken out of the line. Nothing was made." });
}

/** The brand was just saved: the run that waited for it starts. */
export function brandSaved() {
  const job = needsBrand;
  needsBrand = null;
  if (job && messageOf(job)) begin(job);
}

export function brandSkipped() {
  needsBrand = null;
}

/* ── What to make ── */

const listed = (names: string[]) => names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "";
const plainBrief = () => `Ads for ${storedKit()?.name ?? "the brand"}. Each one makes a single clear point.`;

/** Four ads built on one ad share its layout; with more ads each new one takes the structure of one of them. */
function fromAds(ads: AskAttachment[], asked: string): { run: AskRun; note: string } {
  const companies = [...new Set(ads.map((ad) => ad.company))];
  const from = ads.map((ad) => ad.id);
  if (ads.length === 1) return {
    note: `Four ads in your brand, all in the layout of the ${companies[0]} ad.`,
    run: { brief: asked, title: `Remix of the ${companies[0]} ad`, into: null, from, tightness: readTightness(asked) ?? "match" },
  };
  return {
    note: `Four ads in your brand, built on the structure of ${listed(companies)}.`,
    run: { brief: asked || plainBrief(), title: `Built on ${listed(companies)}`, into: null, from },
  };
}

/** An order without an ad to follow: the type the person named, else the one chosen next to the field. */
function ofType(brief: string, title: string, type: number | null): { run: AskRun; note: string } {
  const archetypeNo = type ?? runSetup().archetypeNo ?? undefined;
  return { note: archetypeNo ? typeNote(archetypeNo) : "What kind of ads should these be?", run: { brief, title, into: null, archetypeNo } };
}

const pickNote = (archetypeNo: number) => `Four ads: ${ARCHETYPE_FULL[archetypeNo]}. These from the library are good ones to build on.`;
const typeNote = (archetypeNo: number) => `Four ads: ${ARCHETYPE_FULL[archetypeNo]}. Each one follows a different ad from the library.`;

/** The person said which type the waiting run is. */
export function chooseType(chat: string, message: string, archetypeNo: number) {
  const job = { chat, message };
  const waiting = messageOf(job);
  if (!waiting || isLive(message)) return;
  patch(job, { note: typeNote(archetypeNo), run: { ...waiting.run, archetypeNo } });
  begin(job);
}

/** Remix on a library or radar ad: the chat opens and the ads start there, in the open chat or in a new one. */
export function remix(ad: AdSource) {
  if (!load().open) newChat();
  openAsk();
  const attached = attachmentOf(ad);
  const { run, note } = fromAds([attached], "");
  start(run, note, { text: "Remix this ad", attached: [attached] });
}

/** Ads an answer pointed to. */
export function makeFrom(chat: string, ads: { id: string; company: string; thumb: string }[]) {
  const attached = ads.map(({ id: ad, company, thumb }) => ({ id: ad, company, thumb }));
  const { run, note } = fromAds(attached, "");
  start(run, note, { text: attached.length > 1 ? "Make ads from these" : "Make ads from this one", attached }, chat);
}

type Made = { set: string; run: AskRun | null; ads: GeneratedVariant[] };
const variantsOf = (slots: CanvasSlot[]) => slots.flatMap((slot) => slot.variant ?? []);

/** The ads "bolder" or "more like 2" is about: the last ones made in the chat, else the set open on Generated. */
function lastMade(chat: AskChat | undefined): Made | null {
  for (const item of [...(chat?.messages ?? [])].reverse()) {
    if (item.role !== "run" || item.state !== "done" || !item.set) continue;
    const ads = variantsOf(slotsById(item.ads));
    if (ads.length) return { set: item.set, run: item.run, ads };
  }
  const open = currentSession();
  const ads = variantsOf(canvasSlots());
  return window.location.pathname === "/generated" && open && ads.length ? { set: open, run: null, ads } : null;
}

/** A change to ads already made, in the same set. */
function changed(made: Made, how: Parameters<typeof changeOf>[1]): { run: AskRun; note: string } | null {
  const change = changeOf(made.ads, how);
  if (!change) return null;
  return {
    run: { brief: made.run?.brief ?? plainBrief(), title: made.run?.title ?? "", into: made.set, ...(made.run?.lean ? { lean: made.run.lean } : {}), ...change },
    note: how.kind === "like" ? `Four more like ad ${how.index}.` : how.kind === "bolder" ? "The same ads, bolder." : "Four ads that lead with a number.",
  };
}

/** "More like this" in an ad's detail. */
export function moreLike(variant: GeneratedVariant) {
  const setId = currentSession();
  const brief = load().chats.flatMap((chat) => chat.messages).flatMap((item) => item.role === "run" && item.set === setId ? item.run.brief : []).at(-1);
  openAsk();
  start({ brief: brief ?? plainBrief(), title: variant.headline, into: setId, ...changeOf([variant], { kind: "like", index: 1 }) }, "Four more like this one.", { text: `More like “${variant.headline}”` });
}

/** What an answer's plan makes. */
function planned(plan: AskPlan, made: Made | null, title: string): { run: AskRun; note: string } {
  const like = made && plan.like ? changed(made, { kind: "like", index: plan.like }) : null;
  if (like) return { ...like, run: { ...like.run, brief: plan.brief } };
  if (plan.from.length) return { note: "Four ads, built on the structure of those.", run: { brief: plan.brief, title, into: null, from: plan.from } };
  if (plan.change && made && (!plan.type || plan.type === made.ads[0].archetypeNo)) return { note: "Four new ads with that change.", run: { brief: plan.brief, title, into: made.set, ...sourceOf(made.ads.slice(0, COUNT)) } };
  const open = ofType(plan.brief, title, plan.type);
  return plan.change && made ? { ...open, run: { ...open.run, into: made.set } } : open;
}

/** The answer said what to make. */
function follow(answer: { chat: string; plan: AskPlan } | null) {
  if (!answer || !load().make) return;
  const open = load().chats.find((item) => item.id === answer.chat);
  const said = [...(open?.messages ?? [])].reverse().find((item) => item.role === "user");
  const { run, note } = planned(answer.plan, lastMade(open), said?.role === "user" ? said.text : answer.plan.brief);
  start(run, note, null, answer.chat);
}

/** Sends what the person wrote. A plain order makes ads at once; everything else is answered, and the answer may start a run too. */
export function send(text: string, attached: AskAttachment[] = []) {
  const { make, chats, current } = load();
  if (make) {
    if (attached.length && (!text || isOrder(text) || (!isQuestion(text) && readTightness(text)))) {
      const { run, note } = fromAds(attached, text);
      start(run, note, { text: text || (attached.length > 1 ? "Make ads from these" : "Remix this ad"), attached });
      return;
    }
    if (!attached.length) {
      const how = readChange(text);
      const made = how ? lastMade(chats.find((chat) => chat.id === current)) : null;
      const next = how && made ? changed(made, how) : isOrder(text) ? ofType(text, text, readType(text)) : null;
      if (next) {
        start(next.run, next.note, { text });
        return;
      }
    }
  }
  void ask(text || "What do you think of this ad?", attached).then(follow);
}

export function sendAgain(chat: string) {
  void retry(chat).then(follow);
}

/** Opens one ad of a run in its detail, on whatever page the person is. */
export function showAd(message: RunMessage, ad: string) {
  if (message.set && message.set !== currentSession() && openSession(message.set)) pointAt(message.set);
  setEditing(ad);
}

export function isKept(setId: string | null): boolean {
  return Boolean(setId && recentSets().some((item) => item.id === setId));
}

let asked = false;

/** Once per page load: may this account make ads, and its brand if this browser has none yet. */
export async function loadStudio() {
  if (asked) return;
  asked = true;
  try {
    const response = await fetch("/api/generate/status");
    if (!response.ok) return;
    const payload = (await response.json()) as { kit?: BrandKit | null };
    if (payload.kit?.name && !storedKit()) keepKit(payload.kit);
    set({ make: true });
  } catch {
    // Offline: questions still work once the connection is back.
    asked = false;
  }
}
