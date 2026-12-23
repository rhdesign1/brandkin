"use client";

import { useSyncExternalStore } from "react";
import type { BuildPhase } from "@/lib/generate/build";
import type { BuildEvent } from "@/lib/generate/run";
import type { AdLayout } from "@/lib/generate/layouts";
import type { HistorySet } from "@/lib/generate/history";
import type { AdColors, GeneratedVariant } from "@/lib/generate/types";

export type CanvasSlot = {
  id: string;
  state: "building" | "ready";
  phase: BuildPhase;
  status: string;
  headline: string;
  body: string;
  cta: string;
  width: number;
  height: number;
  colors?: AdColors;
  logoUrl?: string | null;
  imageUrl?: string | null;
  imagePending?: boolean;
  layout?: AdLayout;
  variant?: GeneratedVariant;
};

const slotsKey = "brandkin.canvas";
/** The set this tab is working on, and every set kept for the Recents list in the sidebar. */
const sessionKey = "adkin.session";
const recentsKey = "adkin.recents";
const MAX_RECENTS = 12;

/** `startedAt` comes from the generation log: when the set's first run began. */
export type RecentSet = { id: string; title: string; at: number; slots: CanvasSlot[]; startedAt?: number };

let slots: CanvasSlot[] = [];
let editing: string | null = null;
let onboarding = false;
let session: string | null = null;
let recents: RecentSet[] = [];
let recentsRead = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
/** Sets left while their ads were still being made. They go on out of sight and come back whole when opened. */
const parked = new Map<string, CanvasSlot[]>();
/** Goes up with every change, for readers that look ads up by id. */
let version = 0;
const listeners = new Set<() => void>();
const emptyRecents: RecentSet[] = [];
const emptySlots: CanvasSlot[] = [];

function readRecents(): RecentSet[] {
  if (recentsRead || typeof window === "undefined") return recents;
  recentsRead = true;
  try {
    const saved = JSON.parse(localStorage.getItem(recentsKey) || "[]") as RecentSet[];
    recents = Array.isArray(saved) ? saved.filter((item) => item && typeof item.id === "string" && Array.isArray(item.slots)) : [];
  } catch {
    recents = [];
  }
  return recents;
}

/** Large inline pictures would fill the browser's storage; a kept set falls back to the card without them. */
function lighten(item: RecentSet): RecentSet {
  const drop = (url: string | null | undefined) => (url && url.startsWith("data:") && url.length > 60_000 ? null : url ?? null);
  return {
    ...item,
    slots: item.slots.map((slot) => ({
      ...slot,
      imageUrl: drop(slot.imageUrl),
      variant: slot.variant ? { ...slot.variant, imageUrl: drop(slot.variant.imageUrl) } : slot.variant,
    })),
  };
}

function writeRecents() {
  let list = recents.map(lighten);
  while (list.length) {
    try {
      localStorage.setItem(recentsKey, JSON.stringify(list));
      return;
    } catch {
      // Full storage: forget the oldest set and try again.
      list = list.slice(0, -1);
    }
  }
}

/** Keeps a set in Recents once it holds a finished ad. It moves up only when it gains one, never because it was opened. */
function keepSet(id: string, items: CanvasSlot[]) {
  const ready = items.filter((slot) => slot.state === "ready");
  if (!ready.length) return;
  readRecents();
  const known = recents.find((item) => item.id === id);
  const had = new Set(known?.slots.map((slot) => slot.id));
  const at = known && ready.every((slot) => had.has(slot.id)) ? known.at : Date.now();
  const next: RecentSet = { ...known, id, title: known?.title || "Ads in your brand", at, slots: ready };
  const runs = runsOf(ready);
  // A set brought back from the log goes once the same run is kept here under its own set.
  recents = [next, ...recents.filter((item) => item.id !== id && !(item.id.startsWith("run-") && [...runsOf(item.slots)].every((run) => runs.has(run))))].sort((a, b) => b.at - a.at).slice(0, MAX_RECENTS);
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(writeRecents, 400);
}

const isBuilding = (slot: CanvasSlot) => slot.state === "building";

/** Before another set opens: this one goes on in the background while its ads are being made. */
function park() {
  if (session && slots.some(isBuilding)) parked.set(session, slots);
}

function runsOf(items: CanvasSlot[]): Set<string> {
  return new Set(items.flatMap((slot) => slot.variant?.generationId ?? []));
}

let restored = false;

/**
 * Brings the person's earlier runs back from the server, once per page load, so Recents has them in a
 * new browser too. A run already kept here stays as it is; one that may still be
 * building waits for its own tab.
 */
export async function restoreSets(): Promise<void> {
  if (restored || typeof window === "undefined") return;
  restored = true;
  try {
    const response = await fetch("/api/generate/history");
    if (!response.ok) return;
    const { sets } = (await response.json()) as { sets?: HistorySet[] };
    addHistory(sets ?? []);
  } catch {
    // Offline or signed out: the sets kept in this browser are still there.
  }
}

export function addHistory(sets: HistorySet[]) {
  readRecents();
  const known = new Set(recents.flatMap((item) => [...runsOf(item.slots)]));
  const added = sets
    .filter((item) => !known.has(item.generationId) && Date.now() - item.at > 5 * 60_000)
    .map((item): RecentSet => ({
      id: `run-${item.generationId}`,
      title: item.title,
      at: item.at,
      startedAt: item.at,
      slots: item.variants.map((variant) => ({
        id: variant.id,
        state: "ready",
        phase: "done",
        status: "Reviewing",
        headline: variant.headline,
        body: variant.body,
        cta: variant.cta,
        width: variant.format.width,
        height: variant.format.height,
        colors: variant.colors,
        imageUrl: variant.imageUrl,
        layout: variant.layout,
        variant,
      })),
    }));
  // Sets already here learn when they began and take the time of their last run, which opening them used to overwrite.
  const began = new Map(sets.map((item) => [item.generationId, item.at]));
  let dated = false;
  const kept = recents.map((item) => {
    const runs = [...runsOf(item.slots)];
    const times = runs.flatMap((id) => began.get(id) ?? []);
    if (!times.length) return item;
    const startedAt = item.startedAt ?? Math.min(...times);
    const at = times.length === runs.length ? Math.max(...times) : item.at;
    if (startedAt === item.startedAt && at === item.at) return item;
    dated = true;
    return { ...item, startedAt, at };
  });
  if (!added.length && !dated) return;
  recents = [...kept, ...added].sort((a, b) => b.at - a.at).slice(0, MAX_RECENTS);
  writeRecents();
  // A link to one of these sets was opened before it was here.
  const wanted = new URLSearchParams(window.location.search).get("s");
  if (wanted && wanted !== session && added.some((item) => item.id === wanted)) openSession(wanted);
  else tell();
}

function tell() {
  version += 1;
  for (const listener of listeners) listener();
}

function emit() {
  if (typeof window !== "undefined") {
    sessionStorage.setItem(slotsKey, JSON.stringify(slots.filter((slot) => slot.state === "ready")));
    if (session) sessionStorage.setItem(sessionKey, session);
    else sessionStorage.removeItem(sessionKey);
    if (session) keepSet(session, slots);
  }
  tell();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function canvasSlots(): CanvasSlot[] {
  return slots;
}

export function editingId(): string | null {
  return editing;
}

export function onboardingOpen(): boolean {
  return onboarding;
}

export function recentSets(): RecentSet[] {
  return readRecents();
}

export function currentSession(): string | null {
  return session;
}

export function useRecents(): RecentSet[] {
  return useSyncExternalStore(subscribe, recentSets, () => emptyRecents);
}

export function useCurrentSession(): string | null {
  return useSyncExternalStore(subscribe, currentSession, () => null);
}

/** Starts a new, empty set and lists it in Recents. */
export function startSession(title: string) {
  park();
  session = `set-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 4)}`;
  slots = [];
  readRecents();
  const clean = title.trim().replace(/\s+/g, " ");
  recents = [{ id: session, title: clean || "Ads in your brand", at: Date.now(), slots: [] }, ...recents].slice(0, MAX_RECENTS);
  emit();
}

/** Opens a kept set on the canvas; later runs add to it. */
export function openSession(id: string): boolean {
  if (id === session) return true;
  const found = readRecents().find((item) => item.id === id);
  const live = parked.get(id);
  if (!found && !live) return false;
  park();
  parked.delete(id);
  session = id;
  slots = live ?? (found?.slots ?? []).map((slot) => ({ ...slot, state: "ready" as const, phase: "done" as const, status: "Reviewing" }));
  emit();
  return true;
}

export function removeSession(id: string) {
  readRecents();
  recents = recents.filter((item) => item.id !== id);
  parked.delete(id);
  writeRecents();
  if (session === id) {
    session = null;
    slots = [];
  }
  emit();
}

/** One ad wherever it is: on the canvas, in a set being made in the background, or kept in Recents. */
function slotById(id: string): CanvasSlot | null {
  for (const items of [slots, ...parked.values(), ...readRecents().map((item) => item.slots)]) {
    const found = items.find((slot) => slot.id === id);
    if (found) return found;
  }
  return null;
}

export function slotsById(ids: string[]): CanvasSlot[] {
  return ids.flatMap((id) => slotById(id) ?? []);
}

/** The ads with these ids, live, whichever set is open. */
export function useSlotsById(ids: string[]): CanvasSlot[] {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return slotsById(ids);
}

export function useCanvasSlots(): CanvasSlot[] {
  return useSyncExternalStore(subscribe, canvasSlots, () => emptySlots);
}

export function useEditingId(): string | null {
  return useSyncExternalStore(subscribe, editingId, () => null);
}

export function useOnboardingOpen(): boolean {
  return useSyncExternalStore(subscribe, onboardingOpen, () => false);
}

let hydrated = false;

/** Puts the tab's set back after a reload. Later calls, one per page, only follow a link to a set: ads being made stay as they are. */
export function hydrateStudio() {
  if (typeof window === "undefined") return;
  const wanted = new URLSearchParams(window.location.search).get("s");
  if (hydrated) {
    if (wanted && wanted !== session) openSession(wanted);
    return;
  }
  hydrated = true;
  const kept = sessionStorage.getItem(sessionKey);
  // A link to a kept set (a reload, or Recents opened in a new tab) shows that set.
  if (wanted && wanted !== kept && openSession(wanted)) return;
  session = kept;
  try {
    const savedSlots = JSON.parse(sessionStorage.getItem(slotsKey) || "[]") as CanvasSlot[];
    slots = Array.isArray(savedSlots)
      ? savedSlots.filter((slot) => slot.state === "ready" && slot.variant).map((slot) => ({
          ...slot,
          phase: "done" as const,
          status: "Reviewing",
          headline: slot.variant?.headline || "",
          body: slot.variant?.body || "",
          cta: slot.variant?.cta || "",
          width: slot.variant?.format.width || slot.width || 1080,
          height: slot.variant?.format.height || slot.height || 1080,
          colors: slot.variant?.colors,
          imageUrl: slot.variant?.imageUrl ?? null,
        }))
      : [];
  } catch {
    slots = [];
  }
  emit();
}

export function setOnboarding(open: boolean) {
  onboarding = open;
  emit();
}

type Size = { width: number; height: number };

/** One size for every card, or one per card (cycled) when a run makes several formats. */
export function beginRun(count = 4, size: Size | Size[] = { width: 1080, height: 1350 }): string[] {
  if (!session) startSession("");
  const sizes = Array.isArray(size) ? size : [size];
  const run = Date.now().toString(36);
  const pending = Array.from({ length: count }, (_, index) => ({
    id: `pending-${run}-${index + 1}`,
    state: "building" as const,
    phase: "frame" as const,
    status: "Picking archetype",
    headline: "",
    body: "",
    cta: "",
    width: sizes[index % sizes.length].width,
    height: sizes[index % sizes.length].height,
  }));
  slots = [...pending, ...slots.filter((slot) => slot.state === "ready")];
  emit();
  return pending.map((slot) => slot.id);
}

/** Starts a run in a kept set, which gains the ads, or in a new one called `title`. Says which set it is. */
export function beginRunIn(set: string | null, title: string, count: number, size: Size | Size[]): { set: string; ids: string[] } {
  if (!set || !openSession(set)) startSession(title);
  const ids = beginRun(count, size);
  return { set: session ?? "", ids };
}

/** A run is over: ads that never finished go, and a new set that got none leaves Recents again. */
export function endRun(set: string, ids: string[]) {
  const left = (items: CanvasSlot[]) => items.filter((slot) => !(isBuilding(slot) && ids.includes(slot.id)));
  if (set === session) slots = left(slots);
  const items = set === session ? slots : left(parked.get(set) ?? []);
  if (set !== session && parked.has(set)) {
    keepSet(set, items);
    parked.delete(set);
  }
  if (!items.length && recents.some((item) => item.id === set && !item.slots.length)) {
    recents = recents.filter((item) => item.id !== set);
    if (set === session) session = null;
  }
  emit();
}

function applied(items: CanvasSlot[], id: string, event: BuildEvent): CanvasSlot[] {
  return items.map((slot) => {
    if (slot.id !== id) return slot;
    const next: CanvasSlot = { ...slot, phase: event.phase, status: event.status };
    if (event.colors) next.colors = event.colors;
    if (event.layout) next.layout = event.layout;
    if (event.headline != null) next.headline = event.headline;
    if (event.body != null) next.body = event.body;
    if (event.cta != null) next.cta = event.cta;
    if (event.logoUrl !== undefined) next.logoUrl = event.logoUrl;
    if (event.imageUrl !== undefined) next.imageUrl = event.imageUrl;
    if (event.imagePending != null) next.imagePending = event.imagePending;
    if (event.width) next.width = event.width;
    if (event.height) next.height = event.height;
    if (event.phase === "done" && event.variant) {
      next.state = "ready";
      next.variant = { ...event.variant, id };
    }
    return next;
  });
}

export function applyBuild(id: string, event: BuildEvent) {
  const away = slots.some((slot) => slot.id === id) ? null : [...parked].find(([, items]) => items.some((slot) => slot.id === id));
  if (!away) {
    slots = applied(slots, id, event);
    emit();
    return;
  }
  const [set, items] = away;
  const next = applied(items, id, event);
  parked.set(set, next);
  if (event.phase === "done") keepSet(set, next);
  tell();
}

export function updateVariant(id: string, patch: Partial<GeneratedVariant>) {
  slots = slots.map((slot) => slot.id === id && slot.variant ? { ...slot, variant: { ...slot.variant, ...patch } } : slot);
  emit();
}

/** Empties the canvas and ends the set; it stays in Recents. */
export function clearCanvas() {
  park();
  slots = [];
  session = null;
  emit();
}

export function setEditing(id: string | null) {
  editing = id;
  emit();
}

export function variantById(id: string): GeneratedVariant | null {
  return slots.find((slot) => slot.id === id)?.variant ?? null;
}
