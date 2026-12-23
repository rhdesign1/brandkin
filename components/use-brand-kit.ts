"use client";

import { useEffect, useSyncExternalStore } from "react";
import { needsLook, withLook, type SiteLook } from "@/lib/generate/look";
import { keepKit, onKitChange, storedKit, storedKitSnapshot } from "@/lib/generate/stored-kit";
import type { BrandKit } from "@/lib/generate/types";

/** The brand saved in this browser; whatever shows it is drawn again when it changes. */
export function useStoredKit(): BrandKit | null {
  return useSyncExternalStore(onKitChange, storedKitSnapshot, () => null);
}

const FAILED = "adkin.look.failed";
/** One question per site, shared by every page of this visit. */
let asked: { website: string; answer: Promise<SiteLook | null> } | null = null;

async function ask(website: string, logo: string | null): Promise<SiteLook | null> {
  try {
    if (sessionStorage.getItem(FAILED) === website) return null;
    const response = await fetch("/api/generate/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ look: true, website, logo }) });
    if (response.ok) return ((await response.json()) as { look?: SiteLook }).look ?? null;
    sessionStorage.setItem(FAILED, website);
  } catch {
    // Offline or blocked storage: the next visit asks again.
  }
  return null;
}

/**
 * Brands saved before Adkin knew how a site paints get one look at their site, in the background: gradients or solid colors,
 * real colors in place of made-up ones, and a logo for dark grounds. It asks no model and leaves the person's choices alone.
 */
export function useBrandLook(kit: BrandKit | null, apply: (change: (kit: BrandKit) => BrandKit) => void) {
  const website = kit && needsLook(kit) ? kit.website : null;
  const logo = kit?.logo.primary ?? kit?.logo.icon ?? null;
  useEffect(() => {
    if (!website) return;
    let gone = false;
    if (asked?.website !== website) asked = { website, answer: ask(website, logo) };
    void asked.answer.then((look) => {
      if (look && !gone) apply((current) => (needsLook(current) ? withLook(current, look) : current));
    });
    return () => { gone = true; };
    // The logo goes along with the question; a new logo alone is no reason to ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [website, apply]);
}

/** Puts a change into this browser's copy. The server has already made the same one in its own. */
export function changeStoredKit(change: (kit: BrandKit) => BrandKit) {
  const kit = storedKit();
  if (!kit) return;
  try {
    keepKit(change(kit));
  } catch {
    // Full storage: the server copy has it.
  }
}
