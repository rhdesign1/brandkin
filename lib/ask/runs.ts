"use client";

import { useSyncExternalStore } from "react";
import type { AdSource } from "@/lib/ad-drag";
import { isOrder, isQuestion, readChange } from "@/lib/ask/order";
import { ask, attachmentOf, change, id, load, newChat, openAsk, post, retry, set, type AskAttachment, type AskChat, type AskMessage, type AskRun, type RunMessage } from "@/lib/ask/store";
import type { AskPlan } from "@/lib/ask/types";
import { applyBuild, beginRunIn, canvasSlots, currentSession, endRun, openSession, recentSets, setEditing, setOnboarding, slotsById, type CanvasSlot } from "@/lib/generate/canvas-store";
import { DEFAULTS_EVENT, readDefaults, type GenerationDefaults } from "@/lib/generate/defaults";
import { readLines } from "@/lib/generate/read-lines";
import type { BuildEvent } from "@/lib/generate/run";
import { keepKit, storedKit } from "@/lib/generate/stored-kit";
import { readTightness } from "@/lib/generate/structure";
import { formatById, type BrandKit, type GeneratedVariant, type HookIdea, type Platform } from "@/lib/generate/types";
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
  return running?.message === message || queue.some((job) => job.message === message);
}

function begin(job: Job) {
  if (!storedKit()) {
    needsBrand = job;
    patch(job, { state: "waiting" });
    setOnboarding(true);
    return;
  }
  if (running) {
    queue = [...queue, job];
    patch(job, { state: "queued" });
    return;
  }
  void build(job);
}

function start(run: AskRun, note: string, say: { text: string; attached?: AskAttachment[] } | null, chat?: string) {
  const message: RunMessage = { id: id(), role: "run", state: "queued", note, text: "", run, set: null, ads: [], refs: [], winners: 0 };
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

type StreamLine = BuildEvent & { error?: string; references?: RunMessage["refs"]; scan?: { winners: number } };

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
  const formatIds = picked.format === ALL_FORMATS ? ["meta-1-1", "meta-4-5", "meta-9-16", "li-1-2-1"] : [picked.format];
  const { set: setId, ids } = beginRunIn(run.into, run.title, COUNT, formatIds.map((item) => formatById(item)));
  pointAt(setId);
  set({ running: true, ready: false });
  patch(job, { state: "building", set: setId, ads: ids, text: "", refs: [], winners: 0 });
  let failed = "";
  let samples = 0;
  try {
    const response = await fetch("/api/generate/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brief: run.brief,
        kit,
        hook: run.hook,
        formatId: formatIds[0],
        formatIds,
        direction: run.direction,
        structure: run.structure,
        note: run.ask,
        // A hook or a picked ad already says what kind of ad it is.
        request: run.hook || run.from?.length ? undefined : { goal: picked.goal, archetypeNo: picked.archetypeNo },
        from: run.from,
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
        applyBuild(ids[event.index], event);
        if (event.phase === "done" && event.variant?.providers.copy === "mock") samples += 1;
        if (!still && events.length) await new Promise((resolve) => setTimeout(resolve, event.phase === "headline" ? 36 : 180));
      }
      playing = false;
    };
    await readLines(response, (line) => {
      const event = JSON.parse(line) as StreamLine;
      if (event.error) throw new Error(event.error);
      if (event.scan) patch(job, { winners: event.scan.winners });
      else if (event.references?.length) patch(job, { refs: event.references });
      else if (event.phase) {
        events.push(event);
        void play();
      }
    });
    while (playing || events.length) await new Promise((resolve) => setTimeout(resolve, 40));
  } catch (caught) {
    failed = caught instanceof TypeError ? "The connection was lost. Try again." : caught instanceof Error ? caught.message : "The ads could not be made just now. Try again.";
  }
  const made = slotsById(ids).filter((slot) => slot.state === "ready").map((slot) => slot.id);
  endRun(setId, ids);
  running = null;
  set({ running: false, ready: !load().open && made.length > 0 });
  patch(job, made.length
    ? { state: "done", ads: made, text: made.length < COUNT ? `${made.length} of ${COUNT} ads are ready. ${failed || "The rest did not finish."}` : samples === made.length ? "The copy model did not answer, so these use lines from your brand. Try again in a while for new ones." : "" }
    : { state: "failed", ads: [], set: null, text: failed || "Nothing came back this time. Try again in a moment." });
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

/** With one ad whose structure is known the run stays close to it; otherwise each new ad takes the structure of one of them. */
function fromAds(ads: AskAttachment[], asked: string): { run: AskRun; note: string } {
  const companies = [...new Set(ads.map((ad) => ad.company))];
  const [ad] = ads;
  if (ads.length === 1 && ad.structure) {
    const { archetypeNo, hookType } = ad.structure;
    const tightness = readTightness(asked);
    return {
      note: `Four ads in your brand, built on the layout of the ${ad.company} ad.`,
      run: {
        brief: "Structure from the reference. Fresh copy in the brand kit.",
        title: `Remix of the ${ad.company} ad`,
        into: null,
        hook: { id: "similar", hook: hookType || "direct", archetypeNo: archetypeNo ?? 1, archetype: ARCHETYPE_FULL[archetypeNo ?? 0] ?? "Unlabeled", example: null },
        structure: { ...ad.structure, adId: ad.id, tightness: tightness ?? "match" },
        ask: asked || undefined,
      },
    };
  }
  return {
    note: `Four ads in your brand, built on the structure of ${listed(companies)}.`,
    run: { brief: asked || plainBrief(), title: `Built on ${listed(companies)}`, into: null, from: ads.map((item) => item.id) },
  };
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

const hookOf = (variant: GeneratedVariant): HookIdea => ({ id: "more", hook: variant.headline, archetypeNo: variant.archetypeNo, archetype: variant.archetype, example: null });

type Made = { set: string; run: AskRun | null; ads: CanvasSlot[] };

/** The ads "bolder" or "more like 2" is about: the last ones made in the chat, else the set open on Generated. */
function lastMade(chat: AskChat | undefined): Made | null {
  for (const item of [...(chat?.messages ?? [])].reverse()) {
    if (item.role !== "run" || item.state !== "done" || !item.set) continue;
    const ads = slotsById(item.ads).filter((slot) => slot.variant);
    if (ads.length) return { set: item.set, run: item.run, ads };
  }
  const open = currentSession();
  const ads = canvasSlots().filter((slot) => slot.variant);
  return window.location.pathname === "/generated" && open && ads.length ? { set: open, run: null, ads } : null;
}

/** A change to ads already made, in the same set. */
function changed(made: Made, how: { kind: "like"; index: number } | { kind: "stat" } | { kind: "bolder" }): { run: AskRun; note: string } | null {
  const variant = (how.kind === "like" ? made.ads[how.index - 1] : made.ads[0])?.variant;
  if (!variant) return null;
  const run: AskRun = { brief: made.run?.brief ?? plainBrief(), title: made.run?.title ?? "", into: made.set, hook: hookOf(variant) };
  if (how.kind === "like") return { run, note: `Four more like ad ${how.index}.` };
  if (how.kind === "bolder") return { run: { ...run, direction: "bolder" }, note: "The same message, bolder." };
  return { run: { ...run, direction: "stat", hook: { id: "stat", hook: "The number customers repeat", archetypeNo: 3, archetype: ARCHETYPE_FULL[3] ?? "Number", example: null } }, note: "Four ads that lead with a number." };
}

/** "More like this" in an ad's detail. */
export function moreLike(variant: GeneratedVariant) {
  const setId = currentSession();
  const brief = load().chats.flatMap((chat) => chat.messages).flatMap((item) => item.role === "run" && item.set === setId ? item.run.brief : []).at(-1);
  openAsk();
  start({ brief: brief ?? plainBrief(), title: variant.headline, into: setId, hook: hookOf(variant) }, "Four more like this one.", { text: `More like “${variant.headline}”` });
}

/** The answer said what to make. */
function follow(planned: { chat: string; plan: AskPlan } | null) {
  if (!planned || !load().make) return;
  const { chat, plan } = planned;
  const open = load().chats.find((item) => item.id === chat);
  const made = lastMade(open);
  const said = [...(open?.messages ?? [])].reverse().find((item) => item.role === "user");
  const like = made && plan.like ? changed(made, { kind: "like", index: plan.like }) : null;
  start(
    like
      ? { ...like.run, brief: plan.brief }
      : { brief: plan.brief, title: said?.role === "user" ? said.text : plan.brief, into: plan.change && made ? made.set : null, from: plan.from.length ? plan.from : undefined },
    like?.note ?? (plan.from.length ? "Four ads, built on the structure of those." : "Four ads, one idea each."),
    null,
    chat,
  );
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
      const next = how && made ? changed(made, how) : null;
      if (next) {
        start(next.run, next.note, { text });
        return;
      }
      if (isOrder(text)) {
        start({ brief: text, title: text, into: null }, "Four ads, each built on a different ad that works.", { text });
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
