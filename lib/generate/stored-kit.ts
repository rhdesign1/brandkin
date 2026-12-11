import { coerceBrandKit, type BrandKit } from "@/lib/generate/types";

/** The brand kit saved in this browser, brought up to the current shape (older saves miss fonts, logo, ...). */
export function storedKit(): BrandKit | null {
  if (typeof window === "undefined") return null;
  try {
    return coerceBrandKit(JSON.parse(localStorage.getItem("brandkin.kit") || "null"));
  } catch {
    return null;
  }
}
