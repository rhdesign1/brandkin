"use client";

import { useEffect, useState } from "react";

const KEY = "brandkin.shortlist";

export function readShortlist(): Set<string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]") as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

function writeShortlist(ids: string[]) {
  localStorage.setItem(KEY, JSON.stringify(ids));
  window.dispatchEvent(new Event("brandkin-shortlist"));
}

export function toggleShortlist(id: string): boolean {
  const next = readShortlist();
  const saved = next.has(id);
  if (saved) next.delete(id);
  else next.add(id);
  const ids = [...next];
  writeShortlist(ids);
  void fetch("/api/saved", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adId: id, saved: !saved }),
  }).catch(() => undefined);
  return !saved;
}

let synced = false;

/** Pull this account's saved ads once, and keep bookmarks that exist only in this browser. */
export function syncSaved(): void {
  if (synced) return;
  synced = true;
  const snapshot = JSON.stringify([...readShortlist()].sort());
  void fetch("/api/saved", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids: [...readShortlist()] }),
  }).then(async (response) => {
    if (!response.ok) return;
    const payload = (await response.json()) as { ids?: unknown };
    if (!Array.isArray(payload.ids)) return;
    if (JSON.stringify([...readShortlist()].sort()) !== snapshot) return;
    writeShortlist(payload.ids.filter((id): id is string => typeof id === "string"));
  }).catch(() => undefined);
}

export function useShortlisted(id: string): boolean {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = () => setSaved(readShortlist().has(id));
    sync();
    window.addEventListener("brandkin-shortlist", sync);
    return () => window.removeEventListener("brandkin-shortlist", sync);
  }, [id]);
  return saved;
}
