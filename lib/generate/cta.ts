import { goalById } from "@/lib/generate/references";
import type { BrandKit } from "@/lib/generate/types";

/**
 * What an ad's button may say. A button is a promise: "Start free" on a product with no free plan is a false one, so the
 * copy model chooses among buttons that are known to be true and never writes its own.
 */

const BY_GOAL: Record<string, string[]> = {
  demo: ["Book a demo"],
  trial: ["Start free trial"],
  lead: ["Get the guide"],
  event: ["Save your seat"],
  launch: ["See what's new"],
  awareness: ["Learn more"],
};
/** Promises nothing the brand has not said. */
const PLAIN = ["See how it works", "Learn more"];

const same = (a: string, b: string) => a.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") === b.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");

/** The buttons an ad of this brand may carry, the best first: the brand's own, then the goal's, then plain ones. */
export function ctaChoices(kit: BrandKit | null, brief = "", type: number | null = null): string[] {
  const own = (kit?.ctas ?? []).map((item) => item.trim()).filter((item) => item.length >= 2 && item.length <= 24);
  const goal = Object.keys(BY_GOAL).find((id) => new RegExp(`Goal: ${goalById(id)?.label}`, "i").test(brief));
  const event = type === 10 && /\b(webinar|session|event|conference|workshop|meetup|summit)\b/i.test(brief);
  const out = [...(event ? BY_GOAL.event : []), ...(goal ? BY_GOAL[goal] : []), ...own, ...(own.length || goal ? [] : ["Book a demo"]), ...PLAIN];
  return out.filter((item, index) => out.findIndex((other) => same(other, item)) === index).slice(0, 4);
}

/** The written button when it is one of the choices; otherwise the best choice. */
export function pickCta(written: string | null | undefined, choices: string[]): string {
  return choices.find((item) => same(item, written ?? "")) ?? choices[0] ?? "Learn more";
}
