import type { BrandKit } from "@/lib/generate/types";

export function storedKit(): BrandKit | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
    return parsed?.colors ? parsed : null;
  } catch {
    return null;
  }
}
