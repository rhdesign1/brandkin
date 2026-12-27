import { useSyncExternalStore } from "react";
import type { Found } from "@/components/onboarding-bento";
import { keepKit } from "@/lib/generate/stored-kit";
import { coerceBrandKit, emptyBusiness, type BrandKit, type BusinessProfile } from "@/lib/generate/types";
import { checkProblem, readProblem, siteAddress, type SiteCheck } from "@/lib/welcome/site-address";

/*
 * The site being read during the new setup. It lives outside any one screen, so the reading goes on while the person
 * answers the questions, adds files, and even after they have gone into the app: there, only making ads waits for it.
 * What the person answers meanwhile is kept here and put into the brand the moment it arrives.
 */

export type Reading = {
  website: string;
  figma: string;
  host: string;
  /** What the reader is doing now. */
  stage: string;
  busy: boolean;
  /** Why the site could not be read, in a sentence for the person; never the reader's own words. */
  error: string | null;
  /** The look found so far, before the whole brand is there. */
  found: Found;
  kit: BrandKit | null;
  /** What the person said while the site was read. */
  answers: BusinessProfile;
  /** The person finished the setup and went into the app; the brand is saved for them when it arrives. */
  left: boolean;
  saved: boolean;
  /** A walk-through that saves nothing. */
  preview: boolean;
};

export const FIRST_STAGE = "Opening the homepage";
const START: Reading = { website: "", figma: "", host: "", stage: FIRST_STAGE, busy: false, error: null, found: {}, kit: null, answers: emptyBusiness(), left: false, saved: false, preview: false };

let state: Reading = START;
/** Which read is the one in hand: a read started for another site is dropped when it answers. */
let turn = 0;
const listeners = new Set<() => void>();

function set(next: Partial<Reading>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const readingSnapshot = (): Reading => state;
const serverSnapshot = (): Reading => START;
export function onReading(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useReading = (): Reading => useSyncExternalStore(onReading, readingSnapshot, serverSnapshot);

/** One company under two spellings is one company. Kept here: the server's own name key pulls in code a browser cannot load. */
const nameKey = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");

export function hostOf(url: string): string {
  return url.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
}

/** The brand as it was read, with everything the person said or added while it was read. Nothing they gave is lost. */
export function withAnswers(kit: BrandKit, answers: BusinessProfile): BrandKit {
  const theirs = new Set(answers.competitors.map((item) => nameKey(item.name)));
  return {
    ...kit,
    business: {
      ...kit.business,
      goals: answers.goals,
      platforms: answers.platforms,
      sellsTo: answers.sellsTo ?? kit.business.sellsTo,
      assets: [...kit.business.assets, ...answers.assets.filter((asset) => !kit.business.assets.some((kept) => kept.key === asset.key))],
      adLinks: [...new Set([...kit.business.adLinks, ...answers.adLinks])],
      figmaLinks: [...new Set([...kit.business.figmaLinks, ...answers.figmaLinks])],
      notes: answers.notes || kit.business.notes,
      ...(answers.heardFrom ? { heardFrom: answers.heardFrom } : {}),
      manual: answers.manual ?? kit.business.manual,
      competitors: [...answers.competitors, ...kit.business.competitors.filter((item) => !theirs.has(nameKey(item.name)))],
    },
  };
}

/** The brand to work on before it has been read: the site's name and what the person has said so far. */
export function draftKit(from: Reading = state): BrandKit {
  return from.kit ?? coerceBrandKit({ name: from.host || "Your brand", website: from.website, business: from.answers })!;
}

/**
 * Is this an address that leads somewhere? Asked on the first step, before anything else, so a typo is caught there:
 * first its form, then whether the name exists. Returns what to tell the person, or null when it is fine. A check that
 * cannot be made does not hold them up; the reading itself will say.
 */
export async function addressProblem(website: string): Promise<string | null> {
  const address = siteAddress(website);
  if (!address.ok) return address.message;
  try {
    const response = await fetch(`/api/generate/kit/check?website=${encodeURIComponent(website.trim())}`);
    if (!response.ok) return null;
    const check = (await response.json()) as SiteCheck;
    return check.ok ? null : checkProblem(check.reason, address.host);
  } catch {
    return null;
  }
}

/** Reads the site. Answers already given are kept. */
export async function startReading(input: { website: string; figma: string; preview: boolean }) {
  const mine = ++turn;
  set({ website: input.website, figma: input.figma, host: hostOf(input.website), stage: input.website.trim() ? FIRST_STAGE : "Reading Figma styles", busy: true, error: null, found: {}, kit: null, left: false, saved: false, preview: input.preview });
  try {
    const response = await fetch("/api/generate/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ website: input.website, figmaUrl: input.figma || null, preview: input.preview || undefined }) });
    if (!response.ok || !response.body) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || "The site could not be opened.");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let ready: BrandKit | null = null;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (mine !== turn) return;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as { stage?: string; error?: string; kit?: BrandKit; found?: Found };
        if (event.stage) set({ stage: event.stage });
        if (event.found) set({ found: { ...state.found, ...event.found } });
        if (event.error) throw new Error(event.error);
        if (event.kit) ready = event.kit;
      }
    }
    if (mine !== turn) return;
    if (!ready) throw new Error("The site did not return a brand.");
    set({ kit: withAnswers(coerceBrandKit(ready) ?? ready, state.answers), busy: false });
    if (state.left) save();
  } catch (caught) {
    if (mine === turn) set({ error: readProblem(caught instanceof Error ? caught.message : null, state.host), busy: false });
  }
}

/** Back to the address field: the read in hand is dropped, the answers stay. */
export function resetReading() {
  turn += 1;
  set({ busy: false, error: null, found: {}, kit: null, left: false, saved: false });
}

/** What the person says: into the brand when it is there, kept for it when it is not. */
export function changeBrand(update: (kit: BrandKit) => BrandKit) {
  if (state.kit) set({ kit: update(state.kit) });
  else set({ answers: update(draftKit()).business });
}

/** The setup is finished. With the brand there it is saved now; without it, as soon as it arrives. */
export function finishSetup() {
  set({ left: true });
  if (state.kit) save();
}

function save() {
  const { kit } = state;
  if (!kit || state.saved) return;
  const next: BrandKit = { ...kit, figmaUrl: state.figma.trim() || kit.figmaUrl, business: { ...kit.business, confirmedAt: new Date().toISOString() } };
  set({ kit: next, saved: true });
  if (state.preview) return;
  try {
    keepKit(next);
    localStorage.setItem("brandkin.onboarding.status", "finished");
  } catch {
    // Full or blocked storage: the server copy still saves.
  }
  void fetch("/api/generate/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kit: next }) }).catch(() => undefined);
  // A set of ads asked for while the site was read starts now.
  void import("@/lib/ask/runs").then((runs) => runs.brandSaved()).catch(() => undefined);
}
