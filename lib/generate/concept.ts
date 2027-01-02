import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import { namesCompany, sharesWording } from "@/lib/generate/leak";
import { labelOf, numbersIn, strayNumbers } from "@/lib/generate/numbers";
import type { BrandKit } from "@/lib/generate/types";
import { sourceOfProof, type BrandProof } from "@/lib/proof/proofs";
import { asExtras, siteOf, splitFigure, type AdExtras, type Chart } from "@/lib/render/design";
import { FAMILIES, type FamilyId, type Slot } from "@/lib/render/families";

/** What one ad says: asked for as a whole from the copy model, checked here, and written from the brand's own lines when no model answers. */

export type Draft = { headlines: string[]; body: string; cta: string; extras: AdExtras; scene: string | null; /** What the writer says the big number measures. It comes without the number, so it is no whole stat yet. */ statLabel?: string };

/** Names and lines of other companies, for the checks only. They never reach a model. */
export type Guard = { names: string[]; texts: string[] };
export const NO_GUARD: Guard = { names: [], texts: [] };

/** The parts a layout has beyond headline, body and button: what the model writes for each. */
const PARTS: Record<Exclude<Slot, "quote" | "post">, { json: string; rule: string }> = {
  eyebrow: { json: '"eyebrow":""', rule: "eyebrow: 1 to 3 words saying what this is, such as New feature, Guide or Webinar." },
  stat: { json: '"stat":{"label":""}', rule: "stat.label: what the number measures, 3 to 9 words that read on from the number, without the number itself, so that the two together are understood by someone who knows nothing yet (for example: 4 + days to close the month, down from 11). One phrase, with no dash and no name of who said it. It may hold the other number of the same fact." },
  items: { json: '"items":["","","",""]', rule: "items: 4 points, 2 to 6 words each, concrete things the product does, all in the same grammatical form." },
  details: { json: '"details":[{"title":"","detail":""}]', rule: "details: exactly 4 tiles, title 1 to 3 words, detail at most 8 words, each about a different thing." },
  before_after: { json: '"before":{"label":"","lines":["","",""]},"after":{"label":"","lines":["","",""]}', rule: "before and after: label 1 to 3 words, 3 lines each, at most 6 words a line. Line by line they answer each other. Before is the buyer's day today, never a named competitor." },
  table: { json: '"table":{"them":"","rows":[{"label":"","us":"","them":""}]}', rule: "table: 4 rows. them is the usual way of doing it (Spreadsheets, By hand), never a company's name. label at most 4 words, cells at most 4 words, only facts given here." },
  messages: { json: '"messages":[{"from":"them","name":"","text":""}]', rule: "messages: 3 messages that show the moment. from is them or us, name is a role (Customer, Service desk), never a person's name, text at most 14 words." },
  event: { json: '"event":{"title":"","when":"","where":""}', rule: "event: title at most 7 words. when and where only if the brief says them, otherwise empty strings. Never invent a date or a place." },
  note: { json: '"note":{"title":"","detail":""}', rule: "note: a small card in front of the photo that shows the result the way the product would report it, title at most 5 words, detail at most 8 words. It adds one concrete detail of what happened and never says the headline again." },
};

const isPart = (slot: Slot): slot is keyof typeof PARTS => slot in PARTS;

/** How many headlines are written for each ad; the best one is chosen across the whole set. */
export const CANDIDATES = 6;

/** The rules for one layout. What the ad is about comes in the other message. */
export function copySystem(id: FamilyId, buttons: string[] = [], /** The writer says what the photo shows. Not where the picture is already decided. */ pictured = true): string {
  const family = { ...FAMILIES[id], picture: FAMILIES[id].picture && pictured };
  const parts = family.slots.filter(isPart);
  const fields = [
    `"headlines":[${Array.from({ length: CANDIDATES }, () => '""').join(",")}]`,
    ...(family.body || id === "poster" ? ['"body":""'] : []),
    ...(family.cta ? ['"cta":""'] : []),
    ...parts.map((part) => PARTS[part].json),
    ...(family.picture ? ['"picture":""'] : []),
  ];
  return [
    `You write one B2B ad. Its layout: ${family.about}. Answer with JSON only: {${fields.join(",")}}.`,
    `headlines: ${CANDIDATES} headlines for this one ad, at most ${Math.min(family.words, 14)} words each, each opening in a different way, the strongest first. Each says one thing, in concrete words the buyer uses about their own work. A headline that a competitor could print unchanged is wrong: name what is particular to this product or this buyer. Avoid two short parallel sentences of the kind "Not this. That." unless the ad's hook asks for them. No colon, no exclamation mark, no quotation marks, no emoji.`,
    ...(id === "post" ? ["body: two or three short plain sentences that go on from the headline the way a person writes a post, at most 40 words. No hashtags and no emoji. The post is the brand's own and its name already stands above it: write as the company (we), never as a customer or an employee telling their story, never sign it and never name a person."] : family.body ? ["body: one short sentence that adds to the headline and never repeats it, at most 18 words."] : id === "poster" ? ["body: at most 12 words, or an empty string."] : []),
    ...(family.cta ? [buttons.length ? `cta: exactly one of these, as written: ${buttons.map((item) => `"${item}"`).join(", ")}. A button is a promise, so never write another.` : "cta: at most 3 words, what happens after the click."] : []),
    ...parts.map((part) => PARTS[part].rule),
    ...(family.picture ? ["picture: what the photo shows, 1 or 2 plain sentences that fit every one of the headlines: a moment the buyer lives through, who is there, where, what they do, one or two everyday objects. Real people at work, never a symbol, a metaphor or an empty room. Nothing in it carries writing and every screen faces away."] : []),
    "Use a digit only for a number that stands in the facts or the brief, exactly as written there. Write small counts as words. Never invent a fact, a customer, a price or a date.",
    "Never use another company's name or wording. Never repeat the person's request as a headline.",
    "A customer's name may stand as proof and never as the one the ad speaks to, unless the brief names the company to reach. Never attach a fact to a named customer unless the fact itself names that customer. Never speak of a report, a guide, a case study or an event that the brief or the facts do not mention.",
  ].join("\n");
}

/** A model's line as plain words: without the marks of a formatting language (struck out, bold, code) it sometimes writes in. */
const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/~~[^~]*~~/g, " ").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim().replace(/^["'“”]+|["'“”]+$/g, "").slice(0, max).trim() : "");

/**
 * The object in a model's answer. An answer cut off before its end (it ran out of room) is read up to the last
 * whole value: the headlines come first, so an ad is not lost because its last list stopped half way.
 */
export function looseJson(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  const whole = (value: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(value) as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const full = whole(text.slice(start, text.lastIndexOf("}") + 1));
  if (full) return full;
  // Walk the text once, remembering after each comma which brackets were open there.
  const body = text.slice(start);
  const cuts: { at: number; open: string }[] = [];
  let open = "";
  let quoted = false;
  for (let at = 0; at < body.length; at += 1) {
    const char = body[at];
    if (quoted) {
      if (char === "\\") at += 1;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "{" || char === "[") open += char;
    else if (char === "}" || char === "]") open = open.slice(0, -1);
    else if (char === ",") cuts.push({ at, open });
  }
  const close = (brackets: string) => [...brackets].reverse().map((char) => (char === "{" ? "}" : "]")).join("");
  for (const cut of cuts.reverse().slice(0, 60)) {
    const cutOff = whole(body.slice(0, cut.at) + close(cut.open));
    if (cutOff) return cutOff;
  }
  return null;
}

/** A name signed under a post ("— Maya Ellis"): nobody the brand named said these words, so the line goes. */
export function unsigned(body: string): string {
  return body.replace(/(?:\s*\n|\s+)[—–-]{1,2}\s*\p{Lu}[\p{L}.'’-]+(?:\s+\p{Lu}[\p{L}.'’-]+){0,3}(?:,[^\n]{0,60})?\s*$/u, "").trim();
}

export function readDraft(text: string | null | undefined): Draft | null {
  if (!text) return null;
  const raw = looseJson(text);
  if (!raw) return null;
  // The headlines under the name asked for, or under the one a model sometimes uses instead.
  const written = [raw.headlines, raw.headline, raw.titles, raw.title].flatMap((value) => (Array.isArray(value) ? value : [value]));
  const headlines = [...new Set(written.map((item) => clean(item, 160)).filter(Boolean))];
  if (!headlines.length) return null;
  const scene = clean(raw.picture, 420);
  const stat = raw.stat && typeof raw.stat === "object" ? (raw.stat as Record<string, unknown>) : null;
  // A body keeps its line breaks until a signature under it is taken off.
  const body = typeof raw.body === "string" ? clean(unsigned(raw.body), 240) : "";
  // A chart is the builder's, drawn from a fact. One a writer made up is not a chart of anything.
  const { chart: _made, ...extras } = asExtras(raw);
  return { headlines, body, cta: clean(raw.cta, 32), extras, scene: scene.length >= 20 ? scene : null, statLabel: clean(stat?.label, 120) };
}

/** Everything written on an ad. */
export function wordsOf(ad: { headline: string; body?: string; cta?: string; extras?: AdExtras }): string[] {
  const inside = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(inside) : []);
  return [ad.headline, ad.body ?? "", ad.cta ?? "", ...inside(ad.extras ?? {})].filter(Boolean);
}

/** Texts a number may come from: confirmed proofs, the brief, and names that hold one. */
export function numberSources(kit: BrandKit | null, facts: BrandProof[], brief: string): string[] {
  return [...facts.flatMap((proof) => [proof.text, proof.value, proof.sourceNote]), brief, kit?.name ?? "", ...(kit?.business.products.map((item) => item.name) ?? [])];
}

/** Why a line may not be used, or null. */
export function lineProblem(line: string, sources: string[], guard: Guard): "number" | "name" | "copied" | null {
  if (strayNumbers([line], sources).length) return "number";
  if (guard.names.some((name) => namesCompany(line, name))) return "name";
  return sharesWording(line, guard.texts) ? "copied" : null;
}

/** Headlines that may be printed, in the order they were written. Very long ones go last: they would be set small. */
export function vetted(headlines: string[], id: FamilyId, sources: string[], guard: Guard): string[] {
  const long = (line: string) => line.split(/\s+/).length > FAMILIES[id].words * 1.4;
  const good = headlines.filter((line) => !lineProblem(line, sources, guard));
  return [...good.filter((line) => !long(line)), ...good.filter(long)];
}

/** The parts with nothing in them the ad may not say. A part that breaks a rule is left out and the layout does without it. */
export function vettedExtras(extras: AdExtras, sources: string[], guard: Guard): AdExtras {
  const fine = (value: unknown) => wordsOf({ headline: "", extras: value as AdExtras }).every((line) => !lineProblem(line, sources, guard));
  const out: AdExtras = { ...extras };
  // A chart is drawn from a fact by the code that builds the ad, and stays with the ad while its words pass like any others.
  if (out.chart && !fine(out.chart)) delete out.chart;
  if (out.items) {
    const items = out.items.filter(fine);
    if (items.length >= 3) out.items = items;
    else delete out.items;
  }
  if (out.table) {
    const rows = out.table.rows.filter(fine);
    if (rows.length >= 2 && fine(out.table.them)) out.table = { ...out.table, rows };
    else delete out.table;
  }
  for (const key of ["eyebrow", "details", "messages", "event", "note"] as const) if (out[key] && !fine(out[key])) delete out[key];
  if ((out.before && !fine(out.before)) || (out.after && !fine(out.after))) {
    delete out.before;
    delete out.after;
  }
  return out;
}

const plain = (line: string) => line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** One headline per ad when no one chooses: the first of each that does not open or read like one already taken. */
export function chooseAlone(sets: string[][]): number[] {
  const taken: string[] = [];
  return sets.map((lines) => {
    const fresh = lines.findIndex((line) => !taken.some((other) => plain(other) === plain(line) || sharesWording(line, [other], 3) || plain(other).split(" ").slice(0, 2).join(" ") === plain(line).split(" ").slice(0, 2).join(" ")));
    const pick = Math.max(0, fresh);
    if (lines[pick]) taken.push(lines[pick]);
    return pick;
  });
}

const firstSentence = (text: string | null | undefined) => (text ?? "").split(/(?<=[.!?])\s/)[0]?.trim() ?? "";
const JOINS = /^(and|or|so|with|for|while|when|that|which|because|but|by|from|in|on|to)$/i;
/** The text within so many words, ended where a part of the sentence ends. Empty when it has no such place. */
export function short(text: string, words: number): string {
  const all = text.replace(/[.\s]+$/, "").split(/\s+/).filter(Boolean);
  if (all.length <= words) return all.join(" ");
  for (let at = words; at >= 3; at -= 1) {
    if (JOINS.test(all[at]) || /[,;:]$/.test(all[at - 1])) return all.slice(0, at).join(" ").replace(/[,;:]$/, "");
  }
  return "";
}

/** The number an ad stands on and where it comes from. Words the model wrote about it are used when they carry no number of their own. */
export function statOf(proof: BrandProof, label: string | undefined, kit: BrandKit | null): NonNullable<AdExtras["stat"]> {
  // What is left of the fact after its number is no label when it only trails on ("and 14%, respectively").
  const rest0 = labelOf(proof.text, proof.value);
  const own = /^(and|or|but|respectively)\b|\brespectively\b/i.test(rest0) ? "" : rest0;
  // The writer's words are used when every number in them is the fact's own and none is the big one said again.
  const big = numbersIn(proof.value)[0]?.value;
  // One phrase: what a writer hangs on after a dash ("— Ledgerfen customers") is left off.
  const written = label?.split(/\s+[—–-]\s+/)[0].replace(/[\s,;:.]+$/, "") ?? "";
  const said = written && !strayNumbers([written], [proof.text]).length && !numbersIn(written).some((item) => item.value === big) ? written : own;
  // "4" alone says little and "4 days" says it all: a short unit that follows the number is set large with it.
  const unit = (said.match(UNIT) ? said : own).match(UNIT);
  const withUnit = unit && proof.value.length + unit[1].length <= 9 ? `${proof.value} ${unit[1]}` : proof.value;
  const rest = (text: string) => (withUnit === proof.value ? text : text.replace(UNIT, "").trim());
  return { figure: withUnit, label: rest(said) || rest(own), source: sourceOfProof(proof) || siteOf(kit) };
}

const UNIT = /^(days?|hours?|minutes?|weeks?|months?|years?|times)\b[\s,]*/i;

/** A number the person typed in the brief is theirs to stand behind. */
export function briefProof(brief: string): BrandProof | null {
  const sentence = brief.split(/(?<=[.!?])\s|\n/).find((part) => numbersIn(part).some((item) => /[%×$€£+]|[xkKmMB]$/.test(item.raw)));
  const found = numbersIn(sentence).find((item) => /[%×$€£+]|[xkKmMB]$/.test(item.raw));
  return sentence && found ? { id: "brief", kind: "number", text: sentence.trim(), value: splitFigure(found.raw)?.figure ?? found.raw, person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true } : null;
}

/** An ad from the brand's own lines, for when the copy model does not answer. Never the person's request. */
/** Words in a fact that say its number went down, and words that say it went up. */
const WENT_DOWN = /\b(decreas\w*|reduc\w*|fewer|less(?! than)|lower\w*|drop\w*|declin\w*|cuts?|cutting(?!-)|down\s+(?:by\s+)?\d+|shorter|sav(?:e|es|ed|ing|ings))\b/i;
const WENT_UP = /\b(increas\w*|gr[eo]w\w*|gain\w*|ris(?:e|es|en|ing)|rose|rais\w*|higher|more(?! than)|boost\w*|improv\w*|lift\w*|up\s+(?:by\s+)?\d+|faster|doubl\w*|tripl\w*)\b|\d\s?[x×](?![\p{L}\p{N}])|\+\s?\d|→|\bfrom\b.+\bto\b/iu;

/**
 * Whether a fact says that something changed. Only such a number is drawn as a line that goes up or down from how things
 * were: a level ("99.7% delivery rate", "10,000 customers") has no before, and a line to it would claim one.
 */
export const showsChange = (text: string) => WENT_DOWN.test(text) || WENT_UP.test(text);

/**
 * A fact as a line chart: its number at the end of the brand's line, what it measures, and the level it started from.
 * Null when nothing says what the number measures: a line to a bare number says nothing.
 */
export function chartOf(proof: BrandProof, label: string | undefined, kit: BrandKit | null): Chart | null {
  if (!showsChange(proof.text)) return null;
  const stat = statOf(proof, label, kit);
  // Words, not the number said again.
  if (!stat.figure || stat.label.replace(stat.figure, "").replace(/[^\p{L}]/gu, "").length < 3) return null;
  const name = kit?.name?.trim() ?? "";
  return { figure: stat.figure, label: stat.label, base: name && name.length <= 14 ? `Before ${name}` : "Before", shape: WENT_DOWN.test(`${proof.text} ${stat.label}`) ? "down" : "up" };
}

export function ownDraft(kit: BrandKit | null, id: FamilyId, index: number): Draft {
  const name = kit?.name || "The product";
  const business = kit?.business;
  const lines = [...(kit?.claims ?? []), ...(kit?.headlines ?? []), business?.edge, business?.positioning, firstSentence(business?.summary)]
    .map((line) => (line ?? "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 8 && line.length <= 80);
  const products = business?.products ?? [];
  const slots = FAMILIES[id].slots;
  const extras: AdExtras = {};
  if (slots.includes("items") && products.length >= 3) {
    const items = products.map((item) => short(item.name, 6)).filter(Boolean).slice(0, 5);
    if (items.length >= 3) extras.items = items;
  }
  if (slots.includes("details")) {
    const details = products.map((item) => ({ title: short(item.name, 4), detail: short(item.detail, 9) })).filter((item) => item.title && item.detail).slice(0, 4);
    if (details.length >= 2) extras.details = details;
  }
  return {
    // Each ad of a set starts at another line, and the rest are there when that one is taken.
    headlines: lines.length ? lines.map((_, at) => lines[(index + at) % lines.length]).slice(0, CANDIDATES) : [name],
    body: firstSentence(business?.summary) || kit?.voice?.slice(0, 140) || "",
    cta: kit?.ctas.find((item) => item.length <= 24) || (index % 2 === 0 ? "See the product" : "Book a walkthrough"),
    extras,
    scene: null,
  };
}

/** A customer's words in pieces that are whole sentences, so each ad of a set can print another part of what was said. */
export function quoteParts(quotes: BrandProof[]): { proof: BrandProof; text: string }[] {
  const whole = quotes.filter((proof) => proof.text.length <= 220).map((proof) => ({ proof, text: proof.text }));
  const cut = quotes.flatMap((proof) => {
    const sentences = proof.text.split(/(?<=[.!?])\s+/);
    return sentences.length < 2 ? [] : sentences.filter((line) => line.length >= 40 && line.length <= 180).map((text) => ({ proof, text }));
  });
  const all = [...whole, ...cut];
  return all.length ? all : quotes.slice(0, 1).map((proof) => ({ proof, text: proof.text }));
}

export const typeName = (type: number) => ARCHETYPE_FULL[type] ?? "Outcome scene";
