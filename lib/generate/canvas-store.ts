"use client";

import { useSyncExternalStore } from "react";
import type { GeneratedVariant } from "@/lib/generate/types";

export type CanvasSlot = {
  id: string;
  state: "pending" | "ready";
  variant?: GeneratedVariant;
};

type ChatItem =
  | { id: string; role: "user" | "assistant" | "status"; text: string }
  | { id: string; role: "hooks"; ideas: { id: string; hook: string; archetype: string; example: { company: string; hook: string } | null }[] };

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
    slots = Array.isArray(savedSlots) ? savedSlots.filter((slot) => slot.state === "ready" && slot.variant) : [];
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

export function beginRun(count = 4): string[] {
  const run = Date.now().toString(36);
  const pending = Array.from({ length: count }, (_, index) => ({ id: `pending-${run}-${index + 1}`, state: "pending" as const }));
  slots = [...pending, ...slots.filter((slot) => slot.state === "ready")];
  emit();
  return pending.map((slot) => slot.id);
}

export function revealSlot(id: string, variant: GeneratedVariant) {
  slots = slots.map((slot) => slot.id === id ? { id, state: "ready", variant: { ...variant, id } } : slot);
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
