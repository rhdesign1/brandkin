"use client";

import { useEffect } from "react";
import { uploadedFaces } from "@/lib/generate/font-files";
import { googleSheets, isSystemFont } from "@/lib/generate/font-stack";
import type { KitFont } from "@/lib/generate/types";

export { fontStack, googleFamily } from "@/lib/generate/font-stack";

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
function loadFromGoogle(family: string, weight: number) {
  const candidates = googleSheets(family, weight);
  const key = candidates[0];
  if (tried.has(key)) return;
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

const uploaded = new Map<string, globalThis.FontFace>();

/** Loads the font files the person uploaded. Only they can read them. */
function loadUploaded(fonts: Pick<KitFont, "family" | "files">[]) {
  for (const { family, weight, src } of uploadedFaces(fonts)) {
    const key = `${family}|${weight}|${src}`;
    if (uploaded.has(key)) continue;
    const face = new FontFace(family, `url("${src}")`, { weight, display: "swap" });
    uploaded.set(key, face);
    document.fonts.add(face);
    void face.load().catch(() => { document.fonts.delete(face); uploaded.delete(key); });
  }
}

export function useBrandFonts(fonts: Pick<KitFont, "family" | "weight" | "cssUrl" | "files">[]) {
  const signature = fonts.map((font) => `${font.family}|${font.weight}|${font.cssUrl ?? ""}|${(font.files ?? []).map((file) => `${file.src}:${file.weight}`).join(",")}`).join("§");
  useEffect(() => {
    loadUploaded(fonts);
    for (const font of fonts) {
      if (font.files?.length) continue;
      if (font.cssUrl) addStylesheet(font.cssUrl);
      else if (font.family && !isSystemFont(font.family)) loadFromGoogle(font.family, font.weight);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
