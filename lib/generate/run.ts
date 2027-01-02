import { adIcons } from "@/lib/generate/ad-icons";
import { phaseLabel, type BuildPhase } from "@/lib/generate/build";
import { briefProof, chartOf, chooseAlone, copySystem, NO_GUARD, showsChange, numberSources, ownDraft, quoteParts, readDraft, statOf, typeName, vetted, vettedExtras, wordsOf, type Draft, type Guard } from "@/lib/generate/concept";
import { ctaChoices, pickCta } from "@/lib/generate/cta";
import { chooseTogether } from "@/lib/generate/director";
import { layoutHasImage, setRule, withoutHeadline, type AdLayout } from "@/lib/generate/layouts";
import { fitFrame, focalOf, madeObjects, madePictures, pictureFor, picturesFor, shownBy, visualKeys, type BrandPicture } from "@/lib/generate/visuals";
import { modelChoice } from "@/lib/generate/models";
import { numbersIn, strayNumbers } from "@/lib/generate/numbers";
import { objectPrompt, picturePrompt, pictureRatio, type ObjectGround } from "@/lib/generate/picture";
import { dnaOf, planSet, type AdAngle } from "@/lib/generate/plan";
import { brandGradients } from "@/lib/generate/paint";
import { calmTone } from "@/lib/generate/picture-tone";
import { composeText, generateSupportingImage, providerStatus } from "@/lib/generate/providers";
import { familiesFor, fitting, mediaFor, personOf, stockOf, type Stock } from "@/lib/generate/readiness";
import type { ReferenceAd } from "@/lib/generate/references";
import type { Tightness } from "@/lib/generate/structure";
import { darkGround, palette, type Ground } from "@/lib/generate/templates";
import type { Tilt } from "@/lib/radar/category";
import { hexColour } from "@/lib/radar/colour";
import { quoteByline, type AdFormat, type BrandKit, type GeneratedVariant, type HookIdea, type HouseStyle, type VariantReference } from "@/lib/generate/types";
import { apart, houseGrounds, houseLine, houseOf, houseWords } from "@/lib/generate/house";
import { luminance } from "@/lib/generate/kit-shape";
import { mergeProofs, type BrandProof } from "@/lib/proof/proofs";
import type { AdDesign } from "@/lib/render/design";
import { defaultParams, FAMILIES, paramsOf, type FamilyId, type RenderParams } from "@/lib/render/families";
import { holds, layoutOf, showsPicture, type ZoneLayout } from "@/lib/render/layout";
import { ARCHETYPE_FULL, ARCHETYPE_NOTE } from "@/lib/taxonomy";
import { shapeOf, type BriefAd } from "@/lib/brief/parse";
import { previewSrc } from "@/lib/preview";

const ARCHETYPES = [1, 4, 3, 10, 7];

export function mockHooks(brief: string, kit: BrandKit | null): HookIdea[] {
  const name = kit?.name || "your product";
  const lines = [
    `Stop doing ${name} the slow way`,
    `${name}, without the scramble`,
    `The number ${name} customers repeat`,
    `What changed after ${name}`,
    `A quieter way to run ${name}`,
  ];
  return lines.slice(0, 4).map((hook, index) => {
    const archetypeNo = ARCHETYPES[index] ?? 1;
    return {
      id: `hook-${index + 1}`,
      hook: brief.trim() ? `${hook}` : hook,
      archetypeNo,
      archetype: ARCHETYPE_FULL[archetypeNo] ?? "Outcome",
      example: index % 2 === 0 ? { company: "Mews", hook: "The hotel system that stays out of the way." } : { company: "Linear", hook: "Issue tracking for the way you ship." },
    };
  });
}

export async function suggestHooks(brief: string, kit: BrandKit | null): Promise<{ ideas: HookIdea[]; provider: string }> {
  const fallback = mockHooks(brief, kit);
  const composed = await composeText(
    "You write B2B ad hooks. Return JSON only: {\"ideas\":[{\"hook\":\"\",\"archetypeNo\":1}]}. archetypeNo is 1, 3, 4, 7, or 10. No markdown.",
    `Brand: ${kit?.name ?? "unknown"}. Voice: ${kit?.voice ?? ""}. Brief: ${brief}`,
    { json: true, task: "copy", thinking: "LOW" },
  ).catch(() => null);
  const text = composed?.text ?? null;
  if (!text) return { ideas: fallback, provider: "mock" };
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { ideas?: { hook: string; archetypeNo: number }[] };
    const ideas = (parsed.ideas ?? []).slice(0, 5).map((item, index) => ({
      id: `hook-${index + 1}`,
      hook: String(item.hook || fallback[index]?.hook || "A clearer offer"),
      archetypeNo: ARCHETYPES.includes(item.archetypeNo) ? item.archetypeNo : (ARCHETYPES[index] ?? 1),
      archetype: ARCHETYPE_FULL[item.archetypeNo] ?? ARCHETYPE_FULL[ARCHETYPES[index] ?? 1] ?? "Outcome",
      example: fallback[index]?.example ?? null,
    }));
    return { ideas: ideas.length ? ideas : fallback, provider: composed?.provider ?? "mock" };
  } catch {
    return { ideas: fallback, provider: "mock" };
  }
}

/** Short brand facts for every copy prompt: what the model may claim, and for whom. */
export function brandFacts(kit: BrandKit | null, proofs: BrandProof[] = mergeProofs(kit, null)): string {
  if (!kit) return "Brand: the brand.";
  const parts = [`Brand: ${kit.name}.`];
  if (kit.category) parts.push(`Category: ${kit.category}.`);
  if (kit.audience) parts.push(`Audience: ${kit.audience}.`);
  if (kit.voice) parts.push(`Voice: ${kit.voice.slice(0, 240)}.`);
  const business = kit.business;
  if (business?.summary) parts.push(`What it is: ${business.summary.slice(0, 240)}`);
  if (business?.products.length) parts.push(`Products: ${business.products.slice(0, 5).map((item) => `${item.name}${item.detail ? ` (${item.detail.slice(0, 80)})` : ""}`).join("; ")}.`);
  if (business?.buyers.length) parts.push(`Buyers: ${business.buyers.slice(0, 3).map((item) => item.name).join("; ")}.`);
  if (business?.problem) parts.push(`Problem it solves: ${business.problem.slice(0, 200)}`);
  if (business?.positioning) parts.push(`Positioning: ${business.positioning.slice(0, 200)}`);
  if (business?.edge) parts.push(`Edge: ${business.edge.slice(0, 200)}`);
  if (business?.goals.length) parts.push(`The ad should drive: ${business.goals.join(", ")}.`);
  if (business?.customers.length) parts.push(`Customers the brand names publicly: ${business.customers.slice(0, 8).join(", ")}.`);
  // Only what the brand has confirmed. A line nobody stands behind is not offered to the model at all.
  const facts = proofs.filter((proof) => proof.verified && (proof.kind === "number" || proof.kind === "claim" || proof.kind === "award")).slice(0, 10).map((proof) => proof.text).join("; ");
  parts.push(facts ? `Facts the brand can prove, the only numbers you may use: ${facts.slice(0, 700)}.` : "The brand has given no numbers, so use none.");
  const manual = business?.manual;
  if (manual?.voice) parts.push(`Tone rules from the brand manual: ${manual.voice.slice(0, 240)}`);
  if (manual?.donts.length) parts.push(`The brand manual forbids: ${manual.donts.slice(0, 5).join("; ").slice(0, 400)}.`);
  if (business?.notes) parts.push(`Rules and facts the brand gave in its own words (follow them; legal lines are verbatim): ${business.notes.slice(0, 1200)}`);
  return parts.join(" ");
}

export function referenceOf(ad: { id: string; company: string; storageKey: string | null; href?: string; why?: string }): VariantReference {
  return {
    id: ad.id,
    company: ad.company,
    thumb: ad.storageKey ? previewSrc(ad.storageKey) : "",
    ...(ad.href ? { href: ad.href } : {}),
    ...(ad.why ? { why: ad.why } : {}),
  };
}

export type BuildEvent = {
  index: number;
  phase: BuildPhase;
  status: string;
  layout?: AdLayout;
  width?: number;
  height?: number;
  variant?: GeneratedVariant;
};

/** The stream route may run two minutes; a picture gets what is left of this from the start of the run. */
const IMAGE_BUDGET_MS = 100_000;
const PLAN_MS = 22_000;
const COPY_MS = 30_000;
const CHOICE_MS = 14_000;

function beat(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Yields from several streams as each produces, so one slow card never holds back the others. */
export async function* mergeStreams<T>(streams: AsyncGenerator<T>[]): AsyncGenerator<T> {
  const pull = (index: number) => streams[index].next().then((result) => ({ index, result }));
  const pending = new Map(streams.map((_, index) => [index, pull(index)]));
  while (pending.size) {
    const { index, result } = await Promise.race(pending.values());
    if (result.done) {
      pending.delete(index);
      continue;
    }
    pending.set(index, pull(index));
    yield result.value;
  }
}

/** What "bolder" and the like ask of the copy. */
const DIRECTIONS: Record<string, string> = {
  bolder: "bolder than before: shorter, sharper, one claim, no softeners and no new facts",
  stat: "led by a number from the brand's own proof",
};

export type RunPlan = {
  brief: string;
  kit: BrandKit | null;
  /** What the brand can prove. Left out, the kit's own lines count. */
  proofs?: BrandProof[];
  /** Every size each ad is made in. One ad is written and pictured once, then drawn in all of them. */
  formats: AdFormat[];
  count?: number;
  runId?: string;
  /** The ads to build on. With one, all four ads keep its layout and differ in what they say; with more, each new ad follows one of them. */
  references: ReferenceAd[];
  /** How close to stay to the ads it builds on. */
  tightness?: Tightness;
  /** The ad type the person chose, when they chose one. */
  archetypeNo?: number | null;
  /** The ads to build on were found for that type, not picked by the person. The type then comes before any one ad's layout. */
  found?: boolean;
  /** A follow-up keeps the layouts of the ads it changes: one per ad, or one for all. */
  layouts?: AdLayout[];
  /** A follow-up keeps the messages of the ads it changes, given by their headlines: one per ad, or one for all. */
  messages?: string[];
  direction?: string | null;
  /** What the watched competitors do most, to lean on or to keep away from. */
  tilt?: Tilt | null;
  /** Other companies' names and lines, for checking what was written. Never sent to a model. */
  guard?: Guard;
  /**
   * Ads a brief asks for, one per new ad, with their words. They are printed as the brief has them: nothing is written,
   * planned or chosen for such an ad, and no picture is made for it.
   */
  given?: BriefAd[];
};

/** `wanted` is the layout of the ad it follows; `layout` the one the brand can fill. */
export type AdPlan = { reference: ReferenceAd | null; archetypeNo: number; wanted: AdLayout; layout: AdLayout; params: RenderParams; /** Where the followed ad has its parts, when it was read and the new ad stays close to it. */ places: ZoneLayout | null; /** The ad shows a made picture of one object on the brand's colour. */ object?: boolean; /** The ad it is where no such picture can be made. */ instead?: AdPlan; /** The followed ad shows a chart, so this one shows one of the brand's numbers as a chart. */ chart?: boolean };

/** The colour an ad stands on, as people would name it. */
function groundColour(ground: Ground, kit: BrandKit | null): string | null {
  const colors = palette(kit, ground);
  return hexColour(ground === "page" ? colors.bg : ground === "dark" ? darkGround(colors) : colors.groundBase ?? colors.accent);
}

/** Another of the brand's own grounds, when this one has the colour the whole category uses. */
function apartFrom(colour: string | null, ground: Ground, kit: BrandKit | null): Ground {
  if (!colour || groundColour(ground, kit) !== colour) return ground;
  return (["full", "dark", "page"] as const).find((other) => groundColour(other, kit) !== colour) ?? ground;
}

const nth = <T,>(items: T[] | undefined, index: number): T | null => (items?.length ? items[index % items.length] : null);

/** Which ad each new one follows, and so its type and its layout. Nothing here changes a layout to make a set look varied. */
export function planAds(input: Pick<RunPlan, "references" | "archetypeNo" | "found" | "layouts" | "kit" | "count" | "proofs" | "tightness" | "tilt" | "given"> & { brief?: string }, stock: Stock = stockOf(input.kit, input.proofs ?? mergeProofs(input.kit, null))): AdPlan[] {
  const count = Math.min(8, Math.max(1, input.count ?? 4));
  const fidelity = input.tightness === "looser" ? "inspired" : "close";
  const plans = Array.from({ length: count }, (_, index) => {
    // A row of a brief says what the ad is. A number or a customer's words on the picture are that layout, whatever the brand has on file.
    const row = input.given?.[index];
    if (row) {
      const shape = shapeOf(row);
      const made = familiesFor(shape.archetypeNo);
      const layout: AdLayout = shape.layout === "stat" || shape.layout === "quote" ? shape.layout : fitting(shape.layout ?? made.find((id) => fitting(id, stock, row.onImage) === id) ?? "headline", stock, row.onImage);
      return { reference: null, archetypeNo: shape.archetypeNo, wanted: layout, layout, params: { ...defaultParams(layout), ground: apartFrom(input.tilt?.colour ?? null, defaultParams(layout).ground, input.kit) }, places: null };
    }
    const reference = nth(input.references, index);
    const archetypeNo = reference?.archetypeNo ?? input.archetypeNo ?? 1;
    // Without an ad to follow, the layouts made for the type that this brand can fill, one after another.
    const own = familiesFor(archetypeNo);
    const ready = own.filter((id) => fitting(id, stock, input.brief) === id);
    // An ad found for a type whose own layout is made for another type (its tag and its reading disagree) lends its hook, not its layout.
    const follows = reference && !(input.found && input.archetypeNo != null && !FAMILIES[reference.family].types.includes(input.archetypeNo)) ? reference.family : null;
    const wanted = nth(input.layouts, index) ?? follows ?? nth(ready.length ? ready : own, index) ?? "split";
    // The followed ad shows a chart. With a number of its own the brand shows one too, where that ad has its picture: one
    // chart for each number it has, so no number is drawn twice. The rest of the set keeps the layout and shows a picture.
    const chart = Boolean(reference && follows && fidelity === "close" && !nth(input.layouts, index) && reference.built.blueprint?.visual.kind === "data_viz" && index < stock.numbers.filter((proof) => showsChange(proof.text)).length);
    const layout = chart ? (wanted === "split" ? "split" : "stack") : fitting(wanted, stock, input.brief);
    const params = reference && follows ? paramsOf(layout, reference.built, fidelity) : defaultParams(layout);
    const places = reference && follows && fidelity === "close" ? layoutOf(reference.built.blueprint, layout) : null;
    return { reference, archetypeNo, wanted, layout, params: { ...params, ground: apartFrom(input.tilt?.colour ?? null, params.ground, input.kit) }, places, ...(chart ? { chart } : {}) };
  });
  // A layout the person chose, the one ad they asked to stay close to, or an ad a brief spells out is left as it is.
  const kept = (index: number) => Boolean(input.given?.[index]) || Boolean(nth(input.layouts, index)) || (input.references.length === 1 && input.tightness !== "looser");
  const house = houseOf(input.kit);
  return withMadeObjects(inHouseLook(withOwnPictures(plans, stock, kept, house?.picture ?? null), house, input.tilt?.colour ?? null, input.kit), kept, input.kit);
}

/** Layouts that show a picture or a screen. */
const SHOWS_PICTURE: FamilyId[] = ["ui_crop", "split", "stack", "photo_overlay", "photo_card"];

/** Made objects are on, and there is a model to make them. */
const objectsOn = () => madeObjects() && providerStatus().image !== "mock";

/**
 * One ad in four shows a made picture of a single object that stands for what the ad says, on the brand's own colour,
 * with the line over its calm top. An ad that is type alone gives its place first, so the brand's real screens stay in
 * the set; where there is none, the last ad that shows one does. Numbers, quotes, lists and tables are never given up.
 */
export function withMadeObjects(plans: AdPlan[], kept: (index: number) => boolean, kit: BrandKit | null, on = objectsOn()): AdPlan[] {
  const wanted = on ? Math.floor(plans.length / 4) : 0;
  if (!wanted) return plans;
  const free = plans.map((_, index) => index).filter((index) => !kept(index) && !plans[index].chart);
  const order = [...free.filter((index) => TYPE_ALONE.includes(plans[index].layout)).reverse(), ...free.filter((index) => SHOWS_PICTURE.includes(plans[index].layout)).reverse()];
  const slots = order.slice(0, wanted);
  const house = houseOf(kit);
  // Without a look of its own to keep, the object stands on the brand's gradient where it has one, else on its page; a second one on the other ground.
  const cycle: Ground[] = brandGradients(kit).length ? ["full", "page"] : ["page", "dark"];
  return plans.map((plan, index) => {
    const turn = slots.indexOf(index);
    if (turn < 0) return plan;
    const params: RenderParams = { ...defaultParams("photo_overlay"), anchor: "top", ground: house ? plan.params.ground : cycle[turn % cycle.length], align: house?.align ?? "left", upper: plan.params.upper };
    return { ...plan, layout: "photo_overlay", params, places: null, object: true, instead: plan };
  });
}

/**
 * The look of the brand's own ads on a new set: what each ad stands on, in the shares its own ads use, how the headline
 * is set, whether it is in capitals and whether the ground carries a grid. The layout and what the ad says are not touched.
 */
export function inHouseLook(plans: AdPlan[], house: HouseStyle | null, away: string | null = null, kit: BrandKit | null = null): AdPlan[] {
  if (!house) return plans;
  const grounds = houseGrounds(house, plans.length);
  return plans.map((plan, index) => ({
    ...plan,
    params: {
      ...plan.params,
      ground: apartFrom(away, grounds[index] ?? plan.params.ground, kit),
      // An ad that keeps the places of the one it follows keeps its alignment too: the places were set for it.
      ...(house.align && !plan.places ? { align: house.align } : {}),
      ...(house.upper ? { upper: true } : {}),
      ...(house.grid ? { decoration: "grid" as const } : {}),
    },
  }));
}

/** Layouts that are type alone and say nothing a picture beside them would get in the way of. */
const TYPE_ALONE: FamilyId[] = ["headline", "poster"];

/**
 * A brand that has its own screens or pictures shows them. Where fewer than half of a set would, the ads that are type
 * alone take a layout with a place for one: the product close-up for a screen, the split for a photo or drawing.
 */
export function withOwnPictures(plans: AdPlan[], stock: Stock, kept: (index: number) => boolean = () => false, own: HouseStyle["picture"] = null): AdPlan[] {
  const screen = stock.screens.length > 0;
  const picture = picturesFor("split", stock.pictures).length > 0;
  // A brand whose own ads are type alone keeps them so.
  if ((!screen && !picture) || own === "none") return plans;
  // Where the brand has both, its own ads say which to show: screens for product screens, pictures for photos and drawings.
  const only = !(screen && picture) ? null : own === "product-ui" ? "screen" : own === "photography" || own === "illustration" ? "picture" : null;
  const shows = (plan: AdPlan) => plan.layout === "ui_crop" || FAMILIES[plan.layout].picture;
  let missing = Math.ceil(plans.length / 2) - plans.filter(shows).length;
  let turn = 0;
  return plans.map((plan, index) => {
    if (missing <= 0 || kept(index) || !TYPE_ALONE.includes(plan.layout)) return plan;
    missing -= 1;
    // Otherwise screens and pictures take turns.
    const layout: FamilyId = (only ? only === "screen" : screen && (!picture || turn++ % 2 === 0)) ? "ui_crop" : "split";
    return { ...plan, layout, params: { ...defaultParams(layout), ground: plan.params.ground }, places: null };
  });
}

/** How close one ad stays to the single ad it follows. */
const DISTANCE: Record<Tightness, string> = {
  closer: "Stay close to its hook, its headline shape and its composition.",
  match: "Follow its hook, its headline shape and its composition.",
  looser: "Keep its ad type and hook, and vary the rest.",
};

/**
 * What the copy model reads about one ad: its type, how the ad it follows is built, the brand's facts and, when the set was
 * planned, the one thing this ad says. Of the followed ad it holds structure only.
 */
export function adPrompt(input: RunPlan, plan: AdPlan, index: number, count: number, angle: AdAngle | null = null, proof: BrandProof | null = null): string {
  const { reference } = plan;
  const message = nth(input.messages, index);
  const note = ARCHETYPE_NOTE[plan.archetypeNo];
  return [
    `Ad type: ${typeName(plan.archetypeNo)}${note ? ` (${note})` : ""}.`,
    ...(reference
      ? ["This ad follows the structure of a proven B2B ad. Take its structure only, never its brand, product, numbers or wording.", input.references.length === 1 ? DISTANCE[input.tightness ?? "match"] : "", ...dnaOf(reference)]
      : []),
    input.brief ? `Brief: ${input.brief.replace(/[.\s]+$/, "")}.` : "",
    message ? `Keep the message of this headline, which is the brand's own, and say it in new words: "${message}".` : "",
    brandFacts(input.kit, input.proofs),
    input.tilt?.line ?? "",
    ((house) => (house ? houseWords(house) : null))(houseOf(input.kit)) ?? "",
    angle ? `What this ad says: ${angle.angle.replace(/[.\s]+$/, "")}.` : "",
    proof && plan.layout !== "stat" ? `It stands on this fact: "${proof.text.replace(/[.\s]+$/, "")}".` : "",
    angle?.opening ? `How the headline opens: ${angle.opening.replace(/[.\s]+$/, "")}.` : "",
    closingRoom(plan),
    `Variation ${index + 1} of ${count}.`,
    input.direction ? `Direction: ${DIRECTIONS[input.direction] ?? input.direction}.` : "",
  ].filter(Boolean).join(" ");
}

/**
 * How much text the followed ad has under its headline, where the new ad is set in its places. A writer who does not know
 * writes two sentences for a place that holds five words, and the ad then loses either the text or the layout.
 */
function closingRoom(plan: AdPlan): string {
  const zone = plan.places ? plan.reference?.built.blueprint?.zones.find((item) => item.role === "subhead" || item.role === "body") : null;
  if (!zone) return "";
  const lines = Math.min(4, Math.max(1, zone.type?.maxLines ?? 1));
  // About what one line of reading text holds in that width, at the size an ad is read at.
  const letters = Math.min(180, Math.max(24, Math.round(zone.box.w * lines * 90)));
  return `Under the headline this ad has room for ${lines === 1 ? "one short line" : `${lines} short lines`}: body is at most ${letters} letters, one plain thought, or empty.`;
}

type Written = Draft & { writer: string | null; stat: BrandProof | null; quote: { proof: BrandProof; text: string } | null; angle: string | null; /** The brand's picture the plan chose, by key. */ visual?: string | null; /** The number the ad's chart is drawn from. */ chart?: BrandProof | null };

/** Construction steps for the canvas: the copy of every ad side by side, one choice across the set, then the pictures. */
export async function* streamBuild(input: RunPlan & {
  /** Puts a picture where it stays and gives its address. Without it, the picture travels inside the ad. */
  keepImage?: (url: string) => Promise<string>;
  /** When the request began, where time was already spent before the build (an ad to build on was read first). The build ends as much sooner. */
  startedAt?: number;
}): AsyncGenerator<BuildEvent> {
  const [format] = input.formats;
  const status = providerStatus();
  const runId = input.runId || Date.now().toString(36);
  const started = Math.min(Date.now(), input.startedAt ?? Date.now());
  const left = () => IMAGE_BUDGET_MS - (Date.now() - started);
  const proofs = input.proofs ?? mergeProofs(input.kit, null);
  const stock = stockOf(input.kit, proofs);
  const guard = input.guard ?? NO_GUARD;
  const plans = planAds(input, stock);
  const layouts = plans.map((plan) => plan.layout);
  const allowed = numberSources(input.kit, stock.facts, input.brief);
  const asked = briefProof(input.brief);
  const numbers = asked ? [asked, ...stock.numbers] : stock.numbers;
  const quotes = quoteParts(stock.quotes);

  // The brand's own pictures come before any made one, and with them no icons stand in for the product.
  const keyed = visualKeys(stock);
  const made = madePictures();
  const house = houseOf(input.kit);

  // What each ad says is decided first, with the whole set and all the brand's facts in view. A follow-up already has its message.
  const planned: Promise<(AdAngle | null)[] | null> = status.copy === "mock" || input.messages?.length || input.given?.length
    ? Promise.resolve(null)
    : planSet({
      brief: input.brief,
      facts: brandFacts(input.kit, proofs),
      proofs: stock.facts,
      ads: plans.map((plan) => ({ family: plan.layout, type: plan.archetypeNo, reference: plan.reference, shows: plan.chart ? "chart" as const : plan.object ? "object" as const : shownBy(plan.layout, layoutHasImage(plan.layout), stock) })),
      visuals: keyed,
      made,
      tilt: input.tilt?.line ?? null,
      direction: input.direction ? DIRECTIONS[input.direction] ?? input.direction : null,
      house: house ? houseLine(house) : null,
    }, PLAN_MS).catch(() => null);

  // An object nobody described cannot be made: that ad is what it would have been without one.
  const settled = planned.then((angles) => {
    plans.forEach((plan, index) => {
      if (!plan.object || !plan.instead || angles?.[index]?.scene) return;
      plans[index] = plan.instead;
      layouts[index] = plan.instead.layout;
    });
    return angles;
  });

  /** An ad a brief spells out: its words as they are. Its number and its customer's words are the brief's, signed off by whoever wrote it. */
  function fromBrief(row: BriefAd, layout: AdLayout): Written {
    const shape = shapeOf(row);
    const proof = (more: Partial<BrandProof>): BrandProof => ({ id: "brief", kind: "number", text: row.onImage, value: "", person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true, ...more });
    // The button a brief names is the platform's, under the ad. The image carries what the brief puts on the image.
    const base = { body: "", cta: "", extras: {}, scene: null, statLabel: "", writer: "brief", stat: null, quote: null, angle: row.kind || null, visual: null };
    if (layout === "stat" && shape.layout === "stat") return { ...base, headlines: [shape.label], statLabel: shape.label, stat: proof({ value: shape.figure }) };
    if (layout === "quote" && shape.layout === "quote") return { ...base, headlines: [shape.text], quote: { proof: proof({ kind: "quote", text: shape.text, person: shape.name, role: shape.role, company: shape.company }), text: shape.text } };
    // Several results on one image, each led by its arrow, stand on lines of their own.
    return { ...base, headlines: [(row.onImage || row.headline).replace(/([.!?])\s+(?=[▲▼↑↓△▽])/g, "$1\n")] };
  }

  async function write(index: number): Promise<Written> {
    const given = input.given?.[index];
    if (given) return fromBrief(given, plans[index].layout);
    const angle = (await settled)?.[index] ?? null;
    const plan = plans[index];
    const { layout } = plan;
    const buttons = ctaChoices(input.kit, input.brief, plan.archetypeNo);
    const own = { ...ownDraft(input.kit, layout, index), cta: pickCta(null, buttons) };
    const said = angle?.angle ?? null;
    // A quote is printed as it was said and names who said it: nothing to write.
    const quote = layout === "quote" ? quotes.find((item) => item.proof.id === angle?.proofId) ?? nth(quotes, index) : null;
    if (quote) return { ...own, headlines: [quote.text], body: "", cta: "", extras: {}, writer: null, stat: null, quote, angle: said };
    const seen = keyed.find((item) => item.key === angle?.visual) ?? null;
    // A number the person typed comes first; then the one the plan chose for what was asked; then each in turn.
    const stat = layout === "stat" ? (asked && index === 0 ? asked : numbers.find((item) => item.id === angle?.proofId) ?? nth(numbers, index)) : null;
    const proof = stock.facts.find((item) => item.id === angle?.proofId) ?? null;
    // The number a chart is drawn from: the one the plan chose for this ad where it is a number, else each in turn.
    const changed = numbers.filter((item) => showsChange(item.text));
    const charted = plan.chart ? changed.find((item) => item.id === angle?.proofId) ?? nth(changed, index) : null;
    const ask = (timeoutMs: number) => composeText(
      copySystem(layout, buttons, !plan.object),
      [
        adPrompt(input, plan, index, plans.length, angle, proof),
        plan.object && angle?.scene ? `The ad shows one made picture and nothing else: ${angle.scene.replace(/[.\s]+$/, "")}. The headline goes with that object: it may name it or play on it, and it never speaks of anything else in a picture.` : "",
        seen ? `Beside the words the ad shows the brand's own ${seen.kind === "screen" ? "product screen" : "picture"}: ${seen.label}${seen.feature ? ` (${seen.feature})` : ""}. The words go with what it shows and never describe something it does not show.` : "",
        angle ? "" : setRule(layouts, index),
        charted ? `In place of a picture the ad shows a simple line chart of this fact: "${charted.text}". Its number, ${charted.value}, stands at the end of the line, and stat.label says in two to five words what the number measures, without the number, so that the two read as one ("higher response rates", "fewer inbound calls"). The headline says what that change means for the buyer's work in words of its own; it does not repeat the number.` : "",
        stat ? `The ad is this fact: "${stat.text}". Its number, ${stat.value}, stands very large, and stat.label reads on from it. The headlines are one more line under the two: they say what the fact means for the buyer's work, and repeat neither the number nor the words of the fact. Someone who reads only the number, the label and that line must know what was measured: where the fact's own words leave it out (which work took the days, what rose by the percent), the label names it, and if the label cannot, the headline does. ${stat.value} is the only number shown large: where the plan speaks of another number of the same fact, the label and the line still say what ${stat.value} measures.` : "",
      ].filter(Boolean).join(" "),
      { json: true, task: "copy", thinking: modelChoice().copyEffort ?? "LOW", timeoutMs },
    ).catch(() => null);
    let composed = status.copy === "mock" ? null : await ask(COPY_MS);
    let draft = readDraft(composed?.text);
    // An answer that is not the JSON asked for is asked for once more, before the brand's own lines stand in.
    if (composed?.text && !draft) {
      // Both ends are logged: an answer that starts well and cannot be read was usually cut off or closed wrongly.
      console.warn(`[build] the copy from ${composed.provider} could not be read (${composed.text.length} characters), asking once more: ${composed.text.slice(0, 160)} … ${composed.text.slice(-160)}`);
      composed = await ask(15_000);
      draft = readDraft(composed?.text);
    }
    const headlines = draft ? vetted(draft.headlines, layout, allowed, guard) : [];
    if (draft && !headlines.length) console.warn("[build] every headline broke a rule, the brand's own line is used");
    if (!draft || !headlines.length) return { ...own, extras: vettedExtras(own.extras, allowed, guard), scene: angle?.scene ?? own.scene, writer: null, stat, quote: null, angle: said, visual: angle?.visual ?? null };
    const fine = (line: string) => vetted([line], layout, allowed, guard).length > 0;
    return {
      ...draft,
      headlines,
      body: draft.body && fine(draft.body) ? draft.body : "",
      cta: pickCta(draft.cta, buttons),
      extras: vettedExtras(draft.extras, allowed, guard),
      statLabel: draft.statLabel && fine(draft.statLabel) ? draft.statLabel : "",
      // The planned picture shows the planned claim; the writer's own idea of one stands in when there is no plan.
      scene: angle?.scene ?? draft.scene,
      writer: composed?.provider ?? null,
      stat,
      quote: null,
      angle: said,
      visual: angle?.visual ?? null,
      chart: charted,
    };
  }

  for (let index = 0; index < plans.length; index += 1) yield { index, phase: "frame", status: phaseLabel("frame"), layout: plans[index].layout, width: format.width, height: format.height };

  const written = plans.map((_, index) => write(index));
  // The whole set is in view when each ad gets its headline.
  const chosen = Promise.all(written).then(async (drafts) => {
    const alone = chooseAlone(drafts.map((draft) => draft.headlines));
    // A set a brief spells out has one line for each ad: nothing to choose.
    const together = input.given?.length ? null : await chooseTogether({ brief: input.brief, facts: brandFacts(input.kit, proofs), ads: drafts.map((draft, index) => ({ family: layouts[index], type: typeName(plans[index].archetypeNo), headlines: draft.headlines, angle: draft.angle })) }, Math.min(CHOICE_MS, left() - 30_000));
    return drafts.map((draft, index) => draft.headlines[together?.[index] ?? alone[index]] ?? draft.headlines[0]);
  });

  // Every card gets its own picture, drawn from what the card says. It starts with the copy and runs while the headline is chosen.
  const noImage = { url: null, provider: "mock" as const, prompt: "" };
  // A soft render for a brand shown by its screens, a studio photo for one shown by photos of a thing one can hold.
  const objectLook = stock.screens.length >= stock.pictures.filter((item) => item.kind === "photo").length ? "render" : "photo";
  const objectGround = (ground: Ground): ObjectGround => {
    const colors = palette(input.kit, ground);
    if (ground === "dark") return { base: darkGround(colors), dark: true };
    if (ground === "page") return { base: colors.bg, dark: luminance(colors.bg) < 0.3 };
    const [gradient] = colors.ground ? brandGradients(input.kit) : [];
    return gradient ? { base: gradient.base, wash: gradient.colors } : { base: colors.groundBase ?? colors.accent };
  };
  async function picture(index: number, scene: string | null, places: ZoneLayout | null, shown = false, own: BrandPicture | null = null): Promise<{ url: string | null; provider: string; prompt: string; /** A made object's calm top, light or dark. */ plain?: "light" | "dark" | null }> {
    const { layout, params } = plans[index];
    if (plans[index].object) {
      if (!scene || status.image === "mock") return noImage;
      const ground = objectGround(params.ground);
      const { accent } = palette(input.kit, params.ground);
      // One part of the object takes the brand's accent, unless it would stand on that very colour.
      const prompt = objectPrompt(scene, objectLook, ground, apart(accent, ground.base) < 60 ? null : accent, input.kit);
      const making = generateSupportingImage(prompt, pictureRatio(layout, params, input.formats, null))
        .then(async (made) => ({ ...made, plain: made.url ? await calmTone(made.url) : null, url: made.url && input.keepImage ? await input.keepImage(made.url) : made.url, prompt }))
        .catch((error) => { console.error("[build] object picture failed:", error); return noImage; });
      return Promise.race([making, beat(Math.max(0, left())).then(() => noImage)]);
    }
    // The brand's own picture is shown as it is. Nothing is made beside it or in its place.
    if (own) return layoutHasImage(layout) || shown ? { url: own.src, provider: "brand", prompt: "" } : noImage;
    // A layout without a picture still gets one where the ad it follows has a place that will show it.
    if (!made || input.given?.[index] || status.image === "mock" || !(layoutHasImage(layout) || shown)) return noImage;
    const prompt = picturePrompt(scene, layout, params, input.kit, places);
    const making = generateSupportingImage(prompt, pictureRatio(layout, params, input.formats, places))
      .then(async (made) => ({ ...made, url: made.url && input.keepImage ? await input.keepImage(made.url) : made.url, prompt }))
      .catch((error) => { console.error("[build] picture failed:", error); return noImage; });
    return Promise.race([making, beat(Math.max(0, left())).then(() => noImage)]);
  }

  const one = async function* (index: number): AsyncGenerator<BuildEvent> {
    yield { index, phase: "headline", status: phaseLabel("headline") };
    const draft = await written[index];
    // Read once the ad is written: an ad planned around a made object may by now be the ad it was before.
    const { reference, archetypeNo, layout, params, object } = plans[index];
    yield { index, phase: "copy", status: phaseLabel("copy") };
    // An ad about named channels or tools shows those. Any other gets a picture of the moment it is about.
    const row = input.given?.[index] ?? null;
    // A chart of the brand's number, where the followed ad shows a chart and the number has words for what it measures.
    const chart = plans[index].chart && draft.chart ? chartOf(draft.chart, draft.statLabel || undefined, input.kit) : null;
    // A brief asks for real pictures and screens: no icons stand in for them, and nothing is made.
    const named = !row && !object && !chart && !keyed.length && draft.headlines.some((line) => adIcons(line, layout, input.kit).length);
    // Which of the brand's pictures this ad shows: where the layout has none of its own, one for the place the followed ad has.
    const own = object || chart || layout === "ui_crop" ? null : pictureFor(layoutHasImage(layout) ? layout : "split", stock, index, draft.visual ?? null);
    const { quote, stat } = draft;
    const face = quote && personOf(quote.proof, stock);
    const post = layout === "post" ? { name: input.kit?.name ?? "", role: "" } : null;
    const extras: AdDesign["extras"] = {
      ...draft.extras,
      // A brief's number comes with no source, and the brand's site is not one.
      ...(stat ? { stat: { ...statOf(stat, draft.statLabel || draft.extras.stat?.label, input.kit), ...(input.given?.[index] ? { source: "" } : {}) } } : {}),
      ...(quote ? { quote: { name: quote.proof.person, role: quote.proof.role, company: quote.proof.company } } : {}),
      ...(post?.name ? { post } : {}),
      ...(chart ? { chart } : {}),
      ...(draft.extras.table ? { table: { ...draft.extras.table, us: input.kit?.name || draft.extras.table.us } } : {}),
    };
    const focal = own && focalOf(own);
    const media: AdDesign["media"] = { ...mediaFor(layout, stock, index, draft.visual ?? null), ...(face ? { person: face.src } : {}), ...(focal ? { focal } : {}) };
    // The followed ad's places are kept only where they hold what this ad says, in the size it is made in. With the longest
    // line written for it they are tried before a picture is made for them, and with the chosen line once it is known.
    const given = plans[index].places;
    const held = (line: string, pictured: boolean, text = draft.body) => (given && holds(given, { family: layout, headline: line, body: text, cta: draft.cta, extras, media, picture: pictured }, format) ? given : null);
    const longest = draft.headlines.reduce((long, line) => (line.length > long.length ? line : long), "");
    const roomy = held(longest, true);
    const shown = roomy !== null && showsPicture(roomy, { family: layout, headline: longest, body: draft.body, cta: draft.cta, extras, media, picture: true }, format);
    // A chart is drawn, so nothing is made for its place.
    const early = named || chart ? null : picture(index, draft.scene, roomy, shown, own);
    const headline = (await chosen)[index];
    yield { index, phase: "visual", status: phaseLabel("visual") };
    const icons = named ? adIcons(headline, layout, input.kit) : [];
    const image = icons.length || chart ? noImage : await (early ?? picture(index, draft.scene, roomy, shown, own));
    yield { index, phase: "review", status: phaseLabel("review") };
    const pictured = Boolean(image.url) || icons.length > 0;
    // Text written longer than the followed ad's closing line costs the ad that text, not the layout it follows.
    const whole = held(headline, pictured);
    const lean = !whole && draft.body ? held(headline, pictured, "") : null;
    const places = whole ?? lean;
    // The object did not come: the ad is type alone on the same ground, which its words already fit.
    const bare = Boolean(object) && !image.url;
    const family: AdLayout = bare ? "poster" : layout;
    const drawn: RenderParams = bare ? { ...defaultParams("poster"), ground: params.ground, align: params.align, upper: params.upper } : params;
    // The words stand on the object's calm top as they are, in the ink that reads there.
    if (object && image.url && image.plain) media.plain = image.plain;
    const design: AdDesign = { family, params: media.screen ? { ...drawn, frame: fitFrame(drawn.frame, media.screen) } : drawn, ...(places ? { layout: places } : {}), extras, media };
    const body = lean ? "" : withoutHeadline(draft.body, headline);
    // Which proofs the finished ad stands on, worked out from what it says rather than asked for.
    const said = numbersIn(wordsOf({ headline, body, cta: draft.cta, extras: design.extras }).join(" . ")).map((item) => item.value);
    const used = [stat, chart ? draft.chart : null, quote?.proof, ...stock.facts.filter((proof) => numbersIn(proof.text).some((item) => said.includes(item.value)))].flatMap((proof) => (proof && proof.id !== "brief" ? [proof.id] : []));
    if (used.length) design.proofs = [...new Set(used)];
    const variant: GeneratedVariant = {
      id: `gen-${runId}-${index + 1}`,
      hook: reference?.hookType ?? nth(input.messages, index) ?? "",
      archetypeNo,
      archetype: typeName(archetypeNo),
      headline,
      body,
      cta: draft.cta,
      format,
      ...(input.formats.length > 1 ? { formats: input.formats } : {}),
      colors: palette(input.kit, drawn.ground),
      imagePrompt: image.prompt,
      imageUrl: image.url,
      design,
      layout: family,
      ...(icons.length ? { icons } : {}),
      ...(draft.headlines.length > 1 && !quote ? { lines: draft.headlines.filter((line) => line !== headline) } : {}),
      ...(quote ? { quoteBy: quoteByline({ text: quote.text, name: quote.proof.person, role: quote.proof.role, company: quote.proof.company }) } : {}),
      ...(draft.angle ? { angle: draft.angle } : {}),
      ...(row && (row.caption || row.headline || row.cta) ? { post: { caption: row.caption, headline: row.headline, button: row.cta } } : {}),
      providers: { copy: quote ? "customer" : draft.writer ?? "mock", image: icons.length ? "icons" : chart ? "chart" : image.url ? image.provider : "mock" },
      basedOn: reference?.company ? referenceOf(reference) : null,
    };
    yield { index, phase: "done", status: phaseLabel("done"), variant };
  };
  yield* mergeStreams(plans.map((_, index) => one(index)));
}

/** A second copy pass. Does not call an image model and does not spend a generation run. Numbers stay the ones the ad already had. */
export async function rewriteCopy(current: { headline: string; body: string; cta: string }, kit: BrandKit | null, proofs?: BrandProof[], notes = ""): Promise<{ headline: string; body: string; cta: string; provider: string } | null> {
  const composed = await composeText(
    "Rewrite this B2B ad in the brand's voice. JSON only: {\"headline\":\"\",\"body\":\"\",\"cta\":\"\"}. Keep the same offer and about the same length. A field that is empty stays empty. Use no fact or number that is not given here. No hashtags.",
    `Headline: ${current.headline}. Body: ${current.body}. CTA: ${current.cta}. ${notes ? `What to change: ${notes} ` : ""}${brandFacts(kit, proofs)}`,
    { json: true, task: "copy", thinking: "LOW" },
  ).catch(() => null);
  const text = composed?.text ?? null;
  if (!text || !composed) return null;
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { headline?: string; body?: string; cta?: string };
    const allowed = [...numberSources(kit, (proofs ?? mergeProofs(kit, null)).filter((proof) => proof.verified), ""), current.headline, current.body];
    if (!parsed.headline || strayNumbers([parsed.headline, parsed.body, parsed.cta], allowed).length) return null;
    return { headline: parsed.headline, body: current.body ? parsed.body || current.body : "", cta: current.cta ? parsed.cta || current.cta : "", provider: composed.provider };
  } catch {
    return null;
  }
}

export async function clarify(brief: string, kit: BrandKit | null): Promise<{ question: string; provider: string }> {
  const composed = await composeText(
    "Ask one short clarifying question before writing ads. One sentence. No preamble.",
    `Brand: ${kit?.name ?? "unknown"}. Brief: ${brief}`,
    { task: "copy", thinking: "LOW" },
  ).catch(() => null);
  if (composed?.text?.trim()) return { question: composed.text.trim().slice(0, 280), provider: composed.provider };
  return { question: "Who is this for, and what should they do next?", provider: "mock" };
}
