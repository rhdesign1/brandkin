import { readFollowUp } from "@/lib/generate/intent";

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const ASKS = new Set([
  "how", "what", "which", "why", "who", "whose", "when", "where", "should", "do", "does", "did", "is", "are", "was", "were", "am",
  "jak", "jaký", "jaká", "jaké", "jakou", "co", "který", "která", "které", "kterou", "proč", "proc", "kdo", "kdy", "kde", "kolik", "mám", "mam", "je", "jsou", "umíš", "umis",
]);
const MAKES = new Set([
  "make", "create", "generate", "build", "design", "remix",
  "udělej", "udelej", "vytvoř", "vytvor", "vygeneruj", "generuj", "navrhni", "připrav", "priprav", "postav",
]);
/** Words for an ad as a whole. */
const AD = /^(ads?|adverts?|advertisements?|banners?|creatives?|variants?|reklam\p{L}*|banner\p{L}*|kreativ\p{L}*|inzer[aá]t\p{L}*|variant\p{L}*)$/u;
/** Words for a part of one: the person may want lines to read, not finished ads. */
const PART = /^(headlines?|cop(y|ies)|captions?|hooks?|taglines?|slogans?|ctas?|texts?|lines?|ideas?|nadpis\p{L}*|titul\p{L}*|slogan\p{L}*|popis\p{L}*|text\p{L}*|n[aá]pad\p{L}*)$/u;

/** A question gets an answer, never a run. */
export function isQuestion(text: string): boolean {
  return /\?\s*$/.test(text) || ASKS.has(words(text)[0] ?? "");
}

/** "Make four ads for finance teams": plain enough to start at once. Anything less clear is read by the model. */
export function isOrder(text: string): boolean {
  const said = words(text);
  if (isQuestion(text) && !/^(can|could|will|would) you\b/i.test(text.trim())) return false;
  return said.slice(0, 5).some((word) => MAKES.has(word)) && said.some((word) => AD.test(word)) && !said.some((word) => PART.test(word));
}

/** Short words about the ads just made: "more like 2", "bolder", "try a stat". */
export function readChange(text: string): { kind: "like"; index: number } | { kind: "stat" } | { kind: "bolder" } | null {
  if (isQuestion(text) || words(text).length > 8) return null;
  const said = readFollowUp(text);
  return said.kind === "refine" ? null : said;
}
