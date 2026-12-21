"use client";

import { useSyncExternalStore } from "react";
import type { BuildPhase } from "@/lib/generate/build";
import type { BuildEvent } from "@/lib/generate/run";
import type { AdLayout } from "@/lib/generate/layouts";
import type { GeneratedVariant } from "@/lib/generate/types";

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
  colors?: { bg: string; fg: string; accent: string };
  logoUrl?: string | null;
  imageUrl?: string | null;
  imagePending?: boolean;
  layout?: AdLayout;
  variant?: GeneratedVariant;
};

type ChatItem =
  | { id: string; role: "user" | "assistant" | "status"; text: string }
  | { id: string; role: "hooks"; ideas: { id: string; hook: string; archetype: string; example: { company: string; hook: string } | null }[] }
  | { id: string; role: "reference"; adId: string; company: string; thumb: string; label: string }
  | { id: string; role: "options"; brief: string }
  | { id: string; role: "sources"; refs: { id: string; company: string; thumb: string }[] };

const slotsKey = "brandkin.canvas";
const chatKey = "brandkin.chat";

let slots: CanvasSlot[] = [];
let chat: ChatItem[] = [];
let editing: string | null = null;
let onboarding = false;
const listeners = new Set<() => void>();
const emptySlots: CanvasSlot[] = [];
const emptyChat: ChatItem[] = [];

function emit() {
  for (const listener of listeners) listener();
  if (typeof window === "undefined") return;
  sessionStorage.setItem(slotsKey, JSON.stringify(slots.filter((slot) => slot.state === "ready")));
  sessionStorage.setItem(chatKey, JSON.stringify(chat));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function canvasSlots(): CanvasSlot[] {
  return slots;
}

export function chatItems(): ChatItem[] {
  return chat;
}

export function editingId(): string | null {
  return editing;
}

export function onboardingOpen(): boolean {
  return onboarding;
}

export function useCanvasSlots(): CanvasSlot[] {
  return useSyncExternalStore(subscribe, canvasSlots, () => emptySlots);
}

export function useChatItems(): ChatItem[] {
  return useSyncExternalStore(subscribe, chatItems, () => emptyChat);
}

export function useEditingId(): string | null {
  return useSyncExternalStore(subscribe, editingId, () => null);
}

export function useOnboardingOpen(): boolean {
  return useSyncExternalStore(subscribe, onboardingOpen, () => false);
}

export function hydrateStudio() {
  if (typeof window === "undefined") return;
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
  try {
    const savedChat = JSON.parse(sessionStorage.getItem(chatKey) || "[]") as ChatItem[];
    chat = Array.isArray(savedChat) ? savedChat : [];
  } catch {
    chat = [];
  }
  emit();
}

export function setOnboarding(open: boolean) {
  onboarding = open;
  emit();
}

export function pushChat(item: ChatItem) {
  chat = [...chat, item];
  emit();
}

type Size = { width: number; height: number };

/** One size for every card, or one per card (cycled) when a run makes several formats. */
export function beginRun(count = 4, size: Size | Size[] = { width: 1080, height: 1350 }): string[] {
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

export function applyBuild(id: string, event: BuildEvent) {
  slots = slots.map((slot) => {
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
  emit();
}

export function updateVariant(id: string, patch: Partial<GeneratedVariant>) {
  slots = slots.map((slot) => slot.id === id && slot.variant ? { ...slot, variant: { ...slot.variant, ...patch } } : slot);
  emit();
}

export function clearCanvas() {
  slots = [];
  emit();
}

export function setEditing(id: string | null) {
  editing = id;
  emit();
}

export function variantById(id: string): GeneratedVariant | null {
  return slots.find((slot) => slot.id === id)?.variant ?? null;
}

export function readyVariants(): GeneratedVariant[] {
  return slots.flatMap((slot) => slot.variant ? [slot.variant] : []);
}
