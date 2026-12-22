"use client";

import { useEffect } from "react";
import type { KitFont } from "@/lib/generate/types";

/** Fonts every computer has, or names that are only a fallback: nothing to load for them. */
const SYSTEM = /^(arial|helvetica( neue)?|georgia|times( new roman)?|verdana|tahoma|trebuchet ms|courier( new)?|menlo|monaco|consolas|segoe ui|system-ui|-apple-system|blinkmacsystemfont|sf pro.*|ui-.*|sans-serif|serif|monospace|inherit)$/i;
const SERIF = /serif(?! *sans)|times|georgia|garamond|baskerville|caslon|playfair|merriweather|lora|libre bodoni|bodoni|tiempos|freight|canela|ogg|domaine|reckless|editorial|fraunces|newsreader|spectral|crimson|cormorant|noto serif|pt serif|source serif|ibm plex serif|dm serif/i;

/** The brand's family first; where it is not on the computer, a sans or a serif like it, never the browser's Times. */
export function fontStack(family: string | null | undefined): string | undefined {
  const name = (family || "").replace(/["']/g, "").trim();
  if (!name) return undefined;
  const generic = SERIF.test(name) && !/sans/i.test(name) ? "ui-serif, Georgia, serif" : "ui-sans-serif, system-ui, sans-serif";
  const google = googleFamily(name);
  return google !== name ? `"${name}", "${google}", ${generic}` : `"${name}", ${generic}`;
}

/**
 * The name Google Fonts knows a site's family by. Framer and others name their copies "Inter Display", "Inter Variable"
 * or "… Placeholder"; Google has one Inter with an optical-size axis.
 */
export function googleFamily(family: string): string {
  const base = family.replace(/\s+(variable|placeholder)\b.*$/i, "").trim();
  if (/^inter( display| tight)?$/i.test(base)) return /tight/i.test(base) ? "Inter Tight" : "Inter";
  return base;
}

const tried = new Map<string, Promise<void>>();

function addStylesheet(href: string) {
  if (document.querySelector(`link[data-brand-font="${CSS.escape(href)}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.brandFont = href;
  document.head.appendChild(link);
}

/**
 * Loads each brand font the site named but did not link, from Google Fonts when it is there.
 * A family Google does not have answers 400, and then only the fallback in fontStack shows.
 */
function loadFromGoogle(site: string, weights: number[]) {
  const family = googleFamily(site);
  const key = `${family}|${weights.join(",")}`;
  if (tried.has(key)) return;
  const name = encodeURIComponent(family).replace(/%20/g, "+");
  const candidates = [
    `https://fonts.googleapis.com/css2?family=${name}:wght@${weights.join(";")}&display=swap`,
    `https://fonts.googleapis.com/css2?family=${name}&display=swap`,
  ];
  tried.set(key, (async () => {
    for (const href of candidates) {
      try {
        const response = await fetch(href);
        if (response.ok) return addStylesheet(href);
      } catch {
        return;
      }
    }
  })());
}

export function useBrandFonts(fonts: Pick<KitFont, "family" | "weight" | "cssUrl">[]) {
  const signature = fonts.map((font) => `${font.family}|${font.weight}|${font.cssUrl ?? ""}`).join("§");
  useEffect(() => {
    const byFamily = new Map<string, Set<number>>();
    for (const font of fonts) {
      if (font.cssUrl) {
        addStylesheet(font.cssUrl);
        continue;
      }
      const family = (font.family || "").replace(/["']/g, "").trim();
      if (!family || SYSTEM.test(family)) continue;
      const weights = byFamily.get(family) ?? new Set([400]);
      weights.add(Math.min(900, Math.max(100, Math.round((font.weight || 400) / 100) * 100)));
      byFamily.set(family, weights);
    }
    for (const [family, weights] of byFamily) loadFromGoogle(family, [...weights].sort((a, b) => a - b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
