import type { Platform } from "@/lib/generate/types";

/** What the composer starts with. Set in Settings, kept in this browser. */
export type GenerationDefaults = {
  platforms: Platform[];
  goal: string | null;
  archetypeNo: number | null;
};

const KEY = "brandkin.defaults";
export const DEFAULTS_EVENT = "brandkin-defaults";

export const FALLBACK_DEFAULTS: GenerationDefaults = { platforms: ["Meta"], goal: null, archetypeNo: null };

function platformsOf(value: unknown): Platform[] {
  if (!Array.isArray(value)) return FALLBACK_DEFAULTS.platforms;
  const picked = (["Meta", "LinkedIn"] as const).filter((item) => value.includes(item));
  return picked.length ? picked : FALLBACK_DEFAULTS.platforms;
}

export function readDefaults(): GenerationDefaults {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<GenerationDefaults> | null;
    if (!raw) return FALLBACK_DEFAULTS;
    return {
      platforms: platformsOf(raw.platforms),
      goal: typeof raw.goal === "string" ? raw.goal : null,
      archetypeNo: typeof raw.archetypeNo === "number" ? raw.archetypeNo : null,
    };
  } catch {
    return FALLBACK_DEFAULTS;
  }
}

export function writeDefaults(next: GenerationDefaults) {
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(DEFAULTS_EVENT, { detail: next }));
}
