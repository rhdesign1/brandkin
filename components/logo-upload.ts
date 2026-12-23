"use client";

import { logoKey } from "@/lib/generate/ad-logo";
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
