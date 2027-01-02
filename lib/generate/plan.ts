import { ARCHETYPE_NOTE, facetOf } from "@/lib/taxonomy";
import { typeName } from "@/lib/generate/concept";
import { askJudge, judgeReady } from "@/lib/generate/judge";
import type { ReferenceAd } from "@/lib/generate/references";
import type { BrandProof } from "@/lib/proof/proofs";
import { FAMILIES, type FamilyId } from "@/lib/render/families";
import type { KeyedVisual } from "@/lib/generate/visuals";

/**
 * What each ad of a set says, decided before a word is written. The copy model writes well to a clear angle and badly to
 * "make an ad for this brand": left alone it restates the product. So the strongest model first reads the brand's facts, the
 * brief and how the followed ads are built, and gives every ad one thing to say, the fact it stands on and the picture that
 * shows it. Without an answer in time the ads are written as before.
 */

export type AdAngle = {
  /** The one thing this ad says, to whom. */
  angle: string;
  /** The proof it stands on, by its id. */
  proofId: string | null;
  /** How the headline opens, in general words. */
  opening: string | null;
  /** What the picture shows, for layouts with a made one. */
  scene: string | null;
  /** The brand's own picture the ad shows, by its key. */
  visual: string | null;
};

const coded = (facet: string, code: string | null | undefined): string | null => {
  const value = facetOf(facet)?.values.find((item) => item.code === code);
  return value ? `${value.label_en ?? value.code}${value.definition ? ` (${value.definition})` : ""}` : null;
};

/**
 * How the followed ad is built, in words a writer can use: its hook, the shape of its headline, its tone and length, and the
 * kind of picture. Structure only. Its brand, wording and numbers were kept out when it was read.
 */
export function dnaOf(reference: ReferenceAd | null, forPlan = false): string[] {
  if (!reference) return [];
  const read = reference.built.blueprint ?? null;
  const hook = coded("hook_type", read?.copy.hookType ?? reference.hookType);
  const layout = coded("layout", read?.layoutCode ?? reference.layout);
  const slots = read?.copy.slots.map((slot) => `${slot.name} = ${slot.kind.replace(/_/g, " ")}, about ${slot.words} ${slot.words === 1 ? "word" : "words"}`).join("; ");
  const words = read ? `${read.copy.headlineWords[0]} to ${read.copy.headlineWords[1]} words` : reference.headlineWords ? `about ${reference.headlineWords} words` : null;
  const picture = read?.visual.kind && read.visual.kind !== "none" ? `${read.visual.kind.replace(/_/g, " ")}${read.visual.brief ? `: ${read.visual.brief}` : ""}` : reference.visualDescription;
  return [
    hook ? `Hook: ${hook}.` : "",
    read?.copy.formula ? `Headline shape: ${read.copy.formula}${slots ? ` (${slots})` : ""}.` : "",
    read ? `Tone: ${read.copy.tone}.` : "",
    words ? `Headline length: ${words}${reference.usesNumber && !read ? ", built around a number from the brand's own proof" : ""}.` : "",
    layout ? `Layout: ${layout}.` : "",
    // Only the plan hears of the picture, and takes its kind: a writer who reads the scene writes the same scene again.
    forPlan && picture ? `Kind of picture it uses (take the kind only, never its subject or its scene): ${picture}.` : "",
  ].filter(Boolean);
}

const SYSTEM = [
  "You plan a set of B2B ads before a copywriter writes them. For every ad you decide the one thing it says. The copywriter and the photographer see only your plan, the brand facts and the brief.",
  "angle: one sentence that names the buyer, the moment or cost in their work, and what changes with the product. Build it only on the brand facts and the brief. Be specific to this product: an angle that would fit any company in its category has failed. Prefer the buyer's own situation and words over the product's features. Never invent a fact, a number, a customer or an offer.",
  "proof: the key of the fact the ad stands on, such as P2, or an empty string. An ad whose layout is one huge number must name the fact that best answers the brief. Use each fact for one ad unless the brief asks for one message.",
  "opening: how the headline should open and move, in general words, never the finished headline. When the ad follows another ad, keep to that ad's hook and headline shape; its shape is a pattern to fill with this brand's material. Two short parallel sentences (\"Not this. That.\") read as machine-written: use that shape only when it is the followed ad's own hook.",
  "visual: the key of the brand's own picture the ad shows, such as S2 or V1, or an empty string for an ad that shows none. These are real pictures of the product, shown as they are. Take the picture that shows what the ad says, and build the angle on what that picture really shows: never promise in words what the picture beside them does not show. Use each picture for one ad while there are more.",
  "scene: only for a layout with a generated picture, otherwise an empty string. What the picture shows so the claim is seen at a glance: who, where, doing what, with one or two telling objects, as a photo editor briefs a photographer, in one or two sentences. Follow the kind of picture the followed ad uses. Real work in a real place for this buyer; no symbol or metaphor, no posed stock scene of people smiling at a laptop, and nobody holding their head or rubbing their eyes to act out stress. Nothing in it carries writing and every screen faces away.",
  "For an ad that shows a made object, scene is that object instead, and it is always given: one thing, or a few of the same thing, that stands for what this ad says, the way a product designer would have it built and shot alone in a studio. Say what it is, what it is made of, its colours and one telling detail, in one sentence of at most 40 words. Take something from the buyer's world or from the old way of doing the job that anyone knows at a glance: for a tool that replaces handwritten notes, a small pile of crumpled sticky notes. Never a person or a part of one, never an office or a desk scene, never a screen, a phone or a laptop, never a logo, and nothing with writing on it. Every such ad of a set takes a different object, and its angle is one the object makes clear.",
  "An ad speaks to a kind of buyer, never to a company by name: a customer's name may stand as proof and is never the one addressed, unless the brief names the company to reach. When the followed ad's hook drops a name, address the buyer's role instead.",
  "The ads are seen side by side, so each takes a different angle: one the cost of the problem, one the result, one how it works, one the proof. When the brief asks for one specific message, every ad keeps it and they differ in the angle onto it.",
  "Answer for every ad, in the order given, counted from 0.",
].join("\n");

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ads"],
  properties: {
    ads: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ad", "angle", "proof", "opening", "visual", "scene"],
        properties: { ad: { type: "integer" }, angle: { type: "string" }, proof: { type: "string" }, opening: { type: "string" }, visual: { type: "string" }, scene: { type: "string" } },
      },
    },
  },
};

export type PlanAd = { family: FamilyId; type: number; reference: ReferenceAd | null; /** Which of the brand's own pictures the layout shows. */ shows?: "screen" | "picture" | "object" | "chart" | null };
export type PlanInput = { brief: string; facts: string; proofs: BrandProof[]; ads: PlanAd[]; tilt?: string | null; direction?: string | null; /** The brand's own pictures, by key. */ visuals?: KeyedVisual[]; /** Pictures are made by an image model. */ made?: boolean; /** How the brand's own ads look, for the set to keep. */ house?: string | null };

const SHOWS = {
  screen: "It shows one of the brand's product screens, in a frame: name which in visual, an S key.",
  picture: "It shows one of the brand's own pictures: name which in visual, a V key.",
  object: "It shows one made picture of a single object on the brand's colour, and nothing else: say which object in scene.",
  chart: "In place of a picture it shows a simple line chart of one of the brand's numbers that says something went up or down: choose that number as its proof, a different one for each such ad, and build the angle on what the change means. It has no scene.",
};

/** Short keys for the proofs, so the plan can name one without copying it. */
export const proofKeys = (proofs: BrandProof[]) => proofs.slice(0, 12).map((proof, index) => ({ key: `P${index + 1}`, proof }));

export function planAsk(input: PlanInput): string {
  const keyed = proofKeys(input.proofs);
  return [
    input.facts,
    keyed.length ? `Facts by key:\n${keyed.map(({ key, proof }) => `${key} (${proof.kind}): ${proof.text.slice(0, 260)}`).join("\n")}` : "The brand lists no facts, so no ad may lead with a number or a quote.",
    input.visuals?.length ? `The brand's own pictures by key:\n${input.visuals.map((item) => `${item.key} (${item.kind === "screen" ? "product screen" : "picture"}): ${item.label || "no description"}${item.feature ? `. Shows: ${item.feature}` : ""}${item.whole ? ". A whole app window: the ad shows one part of it up close, so prefer a compact screen where one shows the same thing" : ""}`).join("\n")}` : "",
    input.brief ? `Brief: ${input.brief}` : "",
    input.tilt ?? "",
    input.house ?? "",
    input.direction ? `Direction for the whole set: ${input.direction}.` : "",
    ...input.ads.map((ad, index) => {
      const family = FAMILIES[ad.family];
      const note = ARCHETYPE_NOTE[ad.type];
      return [
        `Ad ${index}: ${typeName(ad.type)}${note ? ` (${note})` : ""}. Layout: ${family.about}. ${ad.shows ? SHOWS[ad.shows] : family.picture && input.made !== false ? "It has a generated picture." : "It has no picture."}`,
        ...(ad.reference ? ["It follows an ad built like this:", ...dnaOf(ad.reference, true).map((line) => `  ${line}`)] : []),
      ].join("\n");
    }),
  ].filter(Boolean).join("\n\n");
}

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().replace(/^["'“”]+|["'“”]+$/g, "").slice(0, max).trim() : "");

/** One angle per ad, or null where the plan has none that can be used. */
export function readPlan(value: unknown, input: PlanInput): (AdAngle | null)[] {
  const rows = (value as { ads?: Record<string, unknown>[] } | null)?.ads ?? [];
  const keyed = proofKeys(input.proofs);
  return input.ads.map((ad, index) => {
    const row = rows.find((item) => item?.ad === index);
    const angle = line(row?.angle, 400);
    if (!row || angle.length < 20) return null;
    const scene = line(row.scene, 420);
    return {
      angle,
      proofId: keyed.find(({ key }) => key === line(row.proof, 8).toUpperCase())?.proof.id ?? null,
      opening: line(row.opening, 300) || null,
      scene: (ad.shows === "object" || (FAMILIES[ad.family].picture && !ad.shows && input.made !== false)) && scene.length >= 20 ? scene : null,
      visual: ad.shows && ad.shows !== "object" ? input.visuals?.find((item) => item.key === line(row.visual, 6).toUpperCase() && item.kind === ad.shows)?.key ?? null : null,
    };
  });
}

export async function planSet(input: PlanInput, timeoutMs: number): Promise<(AdAngle | null)[] | null> {
  if (!judgeReady() || timeoutMs < 6_000 || !input.ads.length) return null;
  const answer = await askJudge({ role: "planner", system: SYSTEM, text: planAsk(input), schema: SCHEMA, effort: "low", maxTokens: 8000 }, { timeoutMs }).catch((error) => {
    console.error("[planner] no answer:", error instanceof Error ? error.message : error);
    return null;
  });
  if (answer?.problem) console.error("[planner]", answer.problem);
  return answer?.value ? readPlan(answer.value, input) : null;
}
