import { coerceBrandKit, type BrandKit } from "@/lib/generate/types";

const KEY = "brandkin.kit";
const CHANGED = "adkin:kit";

/** The brand kit saved in this browser, brought up to the current shape (older saves miss fonts, logo, ...). */
export function storedKit(): BrandKit | null {
  if (typeof window === "undefined") return null;
  try {
    return coerceBrandKit(JSON.parse(localStorage.getItem(KEY) || "null"));
  } catch {
    return null;
  }
}

let rawSeen: string | null | undefined;
let kitSeen: BrandKit | null = null;

/** The saved kit for useSyncExternalStore: the same object until the saved text changes. */
export function storedKitSnapshot(): BrandKit | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // Blocked storage reads as no brand.
  }
  if (raw !== rawSeen) {
    rawSeen = raw;
    kitSeen = storedKit();
  }
  return kitSeen;
}

/** Saves the kit in this browser and tells whatever shows it, in this tab too. Throws when storage is full. */
export function keepKit(kit: unknown) {
  localStorage.setItem(KEY, JSON.stringify(kit));
  window.dispatchEvent(new Event(CHANGED));
}

export function onKitChange(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}
