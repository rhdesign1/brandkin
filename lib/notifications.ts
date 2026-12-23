"use client";

import { useSyncExternalStore } from "react";

/**
 * What the bell in the top bar shows: things that finished while you were doing something else,
 * like a generation run. Kept per browser, newest first, at most twenty.
 */
/** `set` names the set of ads in Recents the notice is about, so the bell can show its ads. */
export type Notice = { id: string; text: string; detail?: string; href?: string; set?: string; at: number; read: boolean };

const KEY = "adkin.notifications";
const LIMIT = 20;
const listeners = new Set<() => void>();
let cache: Notice[] | null = null;
const none: Notice[] = [];

function load(): Notice[] {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]") as Notice[];
    cache = Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.id === "string" && typeof item.text === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}

function save(next: Notice[]) {
  cache = next.slice(0, LIMIT);
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // A full or blocked storage only loses the list.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  function onStorage(event: StorageEvent) {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  }
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useNotices(): Notice[] {
  return useSyncExternalStore(subscribe, load, () => none);
}

export function notify(notice: Omit<Notice, "id" | "at" | "read">) {
  save([{ ...notice, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: Date.now(), read: false }, ...load()]);
}

export function markAllRead() {
  const current = load();
  if (!current.some((item) => !item.read)) return;
  save(current.map((item) => ({ ...item, read: true })));
}
