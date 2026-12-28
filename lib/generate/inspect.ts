import { cleanWords, wordIssues, type WordRules } from "@/lib/generate/ad-words";
import { typeName } from "@/lib/generate/concept";
import { judge, type Critique } from "@/lib/generate/critic";
import type { LeakSource } from "@/lib/generate/leak";
import { nearLines } from "@/lib/generate/near";
import { picturePrompt, pictureRatio } from "@/lib/generate/picture";
import { generateSupportingImage } from "@/lib/generate/providers";
import { rewriteCopy } from "@/lib/generate/run";
import { palette } from "@/lib/generate/templates";
import type { AdCheck, BrandKit, GeneratedVariant } from "@/lib/generate/types";
import type { Issue, IssueCode } from "@/lib/render/check";
import { adSpec, designOf } from "@/lib/render/design";
import { FAMILIES, type RenderParams } from "@/lib/render/families";
import { drawAd, LostPicture } from "@/lib/render/server";

/**
 * What happens to an ad between being made and being shown: code checks its words and every size it is drawn in, a critic looks
 * at it beside the ad it follows, and what they find is put right once. When the tools of the check are not there the ad is
 * shown on its words alone, which are always checked.
 */

export type Inspected = {
  variant: GeneratedVariant;
  missingFonts: string[];
  /** The logo could not be read, so the ad shows the brand's name. */
  noLogo: boolean;
  check: AdCheck;
};

export type InspectInput = WordRules & {
  variant: GeneratedVariant;
  userId: string;
  /** The ad it follows: its picture for the critic, its words to keep out. */
  follows: { picture: Buffer | null; source: LeakSource } | null;
  keepImage?: (url: string) => Promise<string>;
  budgetMs: number;
};

type Look = { variant: GeneratedVariant; png: Buffer | null; issues: Issue[]; critique: Critique | null; missingFonts: string[] };

const blocking = (issues: Issue[]) => issues.filter((issue) => issue.blocking);
const good = (look: Look) => !blocking(look.issues).length && look.critique?.passed !== false;

/** Faults that come from where things stand, not from what the ad says. */
const PLACE_FAULTS = new Set<IssueCode>(["overflow", "small_text", "safe_zone", "contrast"]);

/**
 * The first size is the one the critic sees; the others are checked by code. The places of the followed ad may hold the ad
 * in its first size and not in every other shape (a story is not a square). Such a size is drawn as its family and the rest
 * keep the places: one size that does not work no longer costs the whole ad the layout it follows.
 */
async function draw(variant: GeneratedVariant, input: InspectInput): Promise<Pick<Look, "variant" | "png" | "issues" | "missingFonts">> {
  const sizes = variant.formats?.length ? variant.formats : [variant.format];
  const one = (ad: GeneratedVariant, size: (typeof sizes)[number]) => drawAd({ spec: adSpec(ad, input.kit), size, userId: input.userId, check: true, title: ad.headline });
  let shown = variant;
  let drawn = await Promise.all(sizes.map((size) => one(variant, size)));
  const design = designOf(variant);
  const off = (item: (typeof drawn)[number]) => item.seen.drawn === "zones" && item.issues.some((issue) => issue.blocking && PLACE_FAULTS.has(issue.code));
  if (design.layout && !off(drawn[0])) {
    const out = sizes.filter((_, index) => index > 0 && off(drawn[index]));
    if (out.length) {
      const not = [...new Set([...(design.layout.not ?? []), ...out.map((size) => Math.round((size.width / size.height) * 1000) / 1000)])];
      const plain: GeneratedVariant = { ...variant, design: { ...design, layout: { ...design.layout, not } } };
      shown = plain;
      drawn = await Promise.all(sizes.map((size, index) => (out.includes(size) ? one(plain, size) : drawn[index])));
    }
  }
  const seen = new Set<string>();
  return {
    variant: shown,
    png: drawn[0].png,
    missingFonts: drawn[0].missingFonts,
    issues: drawn.flatMap((item) => item.issues).filter((issue) => (seen.has(issue.code) ? false : seen.add(issue.code))),
  };
}

const brandLine = (kit: BrandKit | null) => kit ? `Brand: ${kit.name}${kit.category ? `, ${kit.category}` : ""}. Its colours: ${kit.colors.slice(0, 5).map((color) => `${color.hex} (${color.role})`).join(", ") || "not known"}. Its fonts: ${kit.fonts.map((font) => font.family).join(", ") || "not known"}.` : "";

export type Repair = { params: Partial<RenderParams>; dropBody: boolean; /** Take a shorter headline that was written for this ad. */ shorter: boolean; copy: string | null; picture: string | null; /** Leave the places of the followed ad and draw the ad as its family. */ plain: boolean };

/** What to change. Faults that code found come first; the critic's wishes only fill in what those leave open. */
export function repairOf(variant: GeneratedVariant, issues: Issue[], critique: Pick<Critique, "passed" | "fixes" | "scores"> | null): Repair {
  const { family, params, layout } = designOf(variant);
  const found = new Set(blocking(issues).map((issue) => issue.code));
  const cramped = found.has("overflow") || found.has("small_text") || found.has("safe_zone");
  const wish = critique && !critique.passed ? critique.fixes : null;
  // The followed ad's places did not hold this ad: its text does not fit or cannot be read there, or the critic finds no order
  // in it. The family's own layout was made for these words, so the ad is drawn in it before anything else is changed.
  const unclear = Boolean(critique && !critique.passed && Math.min(critique.scores.hierarchy ?? 5, critique.scores.legibility ?? 5) < 3);
  const plain = Boolean(layout) && (cramped || found.has("contrast") || unclear);
  const tight = cramped && !plain;
  const next: Partial<RenderParams> = { ...wish?.params };
  if (tight) next.scale = Math.max(0.7, params.scale * 0.84);
  if (found.has("contrast") && !plain && !FAMILIES[family].picture) next.ground = params.ground === "page" ? "dark" : "page";
  if (found.has("contrast") && !plain && family === "photo_overlay") next.anchor = params.anchor === "bottom" ? "top" : "bottom";
  const mark = critique?.scores.picture ?? 5;
  return {
    plain,
    params: next,
    dropBody: Boolean(variant.body) && FAMILIES[family].body && (tight || Boolean(wish?.dropBody)) && family !== "post",
    shorter: tight,
    copy: wish?.copy ?? null,
    // A made picture is made again only for a real fault: it takes as long as the rest of the check together.
    picture: wish && variant.imageUrl && variant.imagePrompt && mark < 3 ? wish.picture ?? "The last picture had visible mistakes." : null,
  };
}

export const isRepair = (repair: Repair) => repair.plain || Object.keys(repair.params).length > 0 || repair.dropBody || repair.shorter || Boolean(repair.copy) || Boolean(repair.picture);

const words = (line: string) => line.split(/\s+/).length;

async function repaired(variant: GeneratedVariant, repair: Repair, input: InspectInput, left: () => number): Promise<GeneratedVariant> {
  const design = designOf(variant);
  const params = { ...design.params, ...repair.params };
  const isQuote = design.family === "quote";
  const [copy, picture] = await Promise.all([
    // A customer's words are never rewritten.
    repair.copy && !isQuote ? rewriteCopy(variant, input.kit, input.proofs, repair.copy) : null,
    repair.picture && left() > 45_000
      ? generateSupportingImage(`${picturePrompt(null, design.family, params, input.kit)} ${repair.picture}`, pictureRatio(design.family, params, variant.formats ?? [variant.format]))
        .then(async ({ url }) => (url && input.keepImage ? input.keepImage(url) : url))
        .catch(() => null)
      : null,
  ]);
  const short = repair.shorter && !copy && !isQuote ? [...(variant.lines ?? [])].filter((line) => words(line) < words(variant.headline)).sort((a, b) => words(a) - words(b))[0] : null;
  const next: GeneratedVariant = {
    ...variant,
    headline: copy?.headline ?? short ?? variant.headline,
    body: repair.dropBody ? "" : copy?.body ?? variant.body,
    // The button was chosen among the ones known to be true. A rewrite does not touch it.
    cta: variant.cta,
    imageUrl: picture ?? variant.imageUrl,
    colors: params.ground === design.params.ground ? variant.colors : palette(input.kit, params.ground),
    design: repair.plain ? { ...(({ layout: _places, ...rest }) => rest)(design), params } : { ...design, params },
  };
  // New words pass the same rules as the first ones; where they do not, the old ones stay.
  const clean = cleanWords({ ...next, lines: [variant.headline, ...(variant.lines ?? [])] }, input);
  return { ...(clean ?? next), headline: clean?.headline ?? variant.headline, lines: [variant.headline, ...(variant.lines ?? [])].filter((line) => line !== clean?.headline) };
}

/** The ad under a headline that is not another company's idea in other words. A customer's words are nobody else's. */
async function own(variant: GeneratedVariant, input: InspectInput): Promise<{ variant: GeneratedVariant; near: boolean }> {
  if (designOf(variant).family === "quote") return { variant, near: false };
  const others = (variant.lines ?? []).slice(0, 6);
  const near = await nearLines([variant.headline, ...others], input.guard.texts);
  if (!near.has(variant.headline)) return { variant: { ...variant, lines: variant.lines?.filter((line) => !near.has(line)) }, near: false };
  const next = cleanWords({ ...variant, headline: "", lines: others.filter((line) => !near.has(line)) }, input);
  return next?.headline ? { variant: next, near: false } : { variant, near: true };
}

export async function inspectAd(given: InspectInput): Promise<Inspected> {
  const started = Date.now();
  const checked = await own(given.variant, given);
  const input = { ...given, variant: checked.variant };
  const left = () => input.budgetMs - (Date.now() - started);
  const said: Issue[] = [...wordIssues(input.variant, input), ...(checked.near ? [{ code: "copied" as const, message: "The headline says the same as a competitor's ad.", blocking: true }] : [])];
  const clean = blocking(said).length ? cleanWords(input.variant, input) : input.variant;
  let usd = 0;
  const ended = (look: Look, passed: boolean, revised: boolean): Inspected => ({
    variant: look.variant,
    missingFonts: look.missingFonts,
    noLogo: look.issues.some((issue) => issue.code === "logo"),
    check: {
      passed,
      safe: !blocking(look.issues).length,
      score: look.critique?.score ?? null,
      ...(look.critique ? { scores: look.critique.scores } : {}),
      notes: [...said, ...look.issues].map((issue) => issue.message).concat(look.critique?.problems ?? []).slice(0, 8),
      revised,
      usd: Math.round(usd * 10_000) / 10_000,
      ms: Date.now() - started,
    },
  });
  if (!clean || checked.near) return ended({ variant: input.variant, png: null, issues: said, critique: null, missingFonts: [] }, false, false);

  const look = async (variant: GeneratedVariant): Promise<Look> => {
    const drawn = await draw(variant, input);
    const { family, params } = designOf(variant);
    // The brand's own lines stand in when no copy model answered. They are the brand's to judge, not the critic's.
    const critique = drawn.png && variant.providers.copy !== "mock" && !blocking(drawn.issues).length
      ? await judge({ png: drawn.png, reference: input.follows?.picture ?? null, source: input.follows?.source ?? null, family, params, picture: Boolean(variant.imageUrl && variant.imagePrompt), type: typeName(variant.archetypeNo), brand: brandLine(input.kit), brief: input.brief }, Math.min(45_000, left() - 4_000))
      : null;
    usd += critique?.usd ?? 0;
    // The ad as it was drawn: a size that left the followed ad's places says so in its design.
    return { critique, ...drawn };
  };

  let first: Look;
  try {
    first = await look(clean).catch((error) => {
      // Without its picture the ad falls back to a layout that needs none.
      if (error instanceof LostPicture && clean.imageUrl) return look({ ...clean, imageUrl: null });
      throw error;
    });
  } catch (error) {
    console.error("[check] the ad could not be drawn, its words were checked:", error instanceof Error ? error.message : error);
    const lost = error instanceof LostPicture;
    return ended({ variant: clean, png: null, issues: lost ? [{ code: "picture", message: error.message, blocking: true }] : [], critique: null, missingFonts: [] }, !lost, clean !== input.variant);
  }
  if (good(first)) return ended(first, true, clean !== input.variant);

  const repair = repairOf(first.variant, first.issues, first.critique);
  if (!isRepair(repair) || left() < 12_000) return ended(first, false, clean !== input.variant);
  try {
    const second = await look(await repaired(first.variant, repair, input, left));
    const better = !blocking(second.issues).length && (blocking(first.issues).length > 0 || (second.critique?.score ?? 0) >= (first.critique?.score ?? 0));
    if (better) return ended(second, good(second) && !(first.critique && !second.critique), true);
  } catch (error) {
    console.error("[check] the repair failed:", error instanceof Error ? error.message : error);
  }
  return ended(first, false, clean !== input.variant);
}
