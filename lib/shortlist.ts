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

export function toggleShortlist(id: string): boolean {
  const next = readShortlist();
  const saved = next.has(id);
  if (saved) next.delete(id);
  else next.add(id);
  localStorage.setItem(KEY, JSON.stringify([...next]));
  window.dispatchEvent(new Event("brandkin-shortlist"));
  return !saved;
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
