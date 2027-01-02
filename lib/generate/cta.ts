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

/** A site's "buttons" also hold its menu and its price switches. A button on an ad says what to do. */
const ACTION = /^(book|get|start|try|see|talk|request|contact|find out|learn|watch|download|sign up|join|register|schedule|explore|read|compare|view|discover|claim|apply|subscribe|buy|shop|order|take|meet|chat|call|speak|save|reserve|create|build|open)\b/i;
const tidy = (item: string) => item.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").replace(/\s+/g, " ").trim();

/** The text as a button, without the arrow it was printed with, or null when it is not one. */
/** Links that open more of a list. They lead nowhere from an ad. */
const MORE_OF_A_LIST = /^(view|see|show|load|browse|read|explore) (all|more|less)\b/i;

export function asButton(text: string): string | null {
  const item = tidy(text);
  return item.length >= 4 && item.length <= 24 && item.split(" ").length <= 4 && ACTION.test(item) && !MORE_OF_A_LIST.test(item) ? item : null;
}

const same = (a: string, b: string) => a.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") === b.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");

/** The buttons an ad of this brand may carry, the best first: the brand's own, then the goal's, then plain ones. */
export function ctaChoices(kit: BrandKit | null, brief = "", type: number | null = null): string[] {
  const own = (kit?.ctas ?? []).flatMap((item) => asButton(item) ?? []);
  const goal = Object.keys(BY_GOAL).find((id) => new RegExp(`Goal: ${goalById(id)?.label}`, "i").test(brief));
  const event = type === 10 && /\b(webinar|session|event|conference|workshop|meetup|summit)\b/i.test(brief);
  const out = [...(event ? BY_GOAL.event : []), ...(goal ? BY_GOAL[goal] : []), ...own, ...(own.length || goal ? [] : ["Book a demo"]), ...PLAIN];
  return out.filter((item, index) => out.findIndex((other) => same(other, item)) === index).slice(0, 4);
}

/** The written button when it is one of the choices; otherwise the best choice. */
export function pickCta(written: string | null | undefined, choices: string[]): string {
  return choices.find((item) => same(item, written ?? "")) ?? choices[0] ?? "Learn more";
}
