"use client";

import { logoKey } from "@/lib/generate/ad-logo";
import { contrast } from "@/lib/generate/kit-shape";
import { readLogo } from "@/lib/generate/logo-pixels";
import type { KitLogo } from "@/lib/generate/types";

const WIDTH = 480;
const HEIGHT = 240;

function dataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("unreadable")));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** A picked file as the brand's logo, with its versions for dark and for light grounds. */
export async function logoFromFile(file: File, before: KitLogo): Promise<KitLogo> {
  const primary = await dataUrl(file);
  const plain: KitLogo = { ...before, primary, light: null, dark: null, madeFrom: null };
  try {
    const image = new Image();
    image.src = primary;
    await image.decode();
    const scale = Math.min(WIDTH / (image.naturalWidth || WIDTH), HEIGHT / (image.naturalHeight || HEIGHT));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((image.naturalWidth || WIDTH) * scale));
    canvas.height = Math.max(1, Math.round((image.naturalHeight || HEIGHT) * scale));
    const ink = canvas.getContext("2d");
    if (!ink) return plain;
    ink.drawImage(image, 0, 0, canvas.width, canvas.height);
    const read = readLogo(ink.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    if (!read) return plain;
    const png = (pixels: Uint8ClampedArray) => {
      const out = ink.createImageData(canvas.width, canvas.height);
      out.data.set(pixels);
      ink.putImageData(out, 0, 0);
      return canvas.toDataURL("image/png");
    };
    return { ...plain, light: png(read.light), dark: read.dark ? png(read.dark) : null, madeFrom: logoKey(primary) };
  } catch {
    // A picture the browser cannot draw is kept as it came.
    return plain;
  }
}

/** The brand's own version of its logo for a dark or a light ground, in place of the one Adkin drew. */
export async function logoVersionFromFile(file: File, before: KitLogo, ground: "dark" | "light"): Promise<KitLogo> {
  const own = before.primary ?? before.icon;
  const src = await dataUrl(file);
  if (!own) return logoFromFile(file, before);
  // Versions drawn from another picture do not belong to this logo.
  const current = before.madeFrom === logoKey(own);
  const versions = { light: current ? before.light : null, dark: current ? before.dark : null };
  return { ...before, ...versions, [ground === "dark" ? "light" : "dark"]: src, madeFrom: logoKey(own) };
}

/** How well a logo stands out from a ground, from 1 (gone) up. Null where the browser may not look at its pixels. */
export async function logoContrast(src: string, ground: string): Promise<number | null> {
  try {
    const image = new Image();
    if (/^https?:/.test(src)) image.crossOrigin = "anonymous";
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = Math.max(1, Math.round(160 / ((image.naturalWidth || 160) / (image.naturalHeight || 80))));
    const ink = canvas.getContext("2d");
    if (!ink) return null;
    ink.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = ink.getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    let count = 0;
    for (let at = 0; at < data.length; at += 4) {
      if (data[at + 3] < 128) continue;
      sum += contrast(ground, `#${[data[at], data[at + 1], data[at + 2]].map((value) => value.toString(16).padStart(2, "0")).join("")}`);
      count += 1;
    }
    return count ? sum / count : null;
  } catch {
    return null;
  }
}
