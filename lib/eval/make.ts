import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { supabaseConfigured } from "@/lib/auth";
import { storedPicture } from "@/lib/blueprint/picture";
import { ownerPrefix } from "@/lib/brand-assets";
import { EVAL_KITS } from "@/lib/eval/brands";
import { ADS_PER_BRIEF, type EvalBrief } from "@/lib/eval/briefs";
import type { EvalAdRow, EvalPicture, VersionRow } from "@/lib/eval/store";
import { metered, type Spend } from "@/lib/generate/cost";
import { inspectAd } from "@/lib/generate/inspect";
import { keepPicture } from "@/lib/generate/keep-picture";
import { readChoice, withModels } from "@/lib/generate/models";
import { stockOf } from "@/lib/generate/readiness";
import { streamBuild } from "@/lib/generate/run";
import { guardFor, libraryStarts, pickedStarts } from "@/lib/generate/starts";
import { coerceBrandKit, formatById, type BrandKit, type GeneratedVariant } from "@/lib/generate/types";
import { saveLocalMedia, saveRemoteMedia } from "@/lib/media";
import { mergeProofs, type BrandProof } from "@/lib/proof/proofs";
import { adSpec } from "@/lib/render/design";
import { drawAd } from "@/lib/render/server";

const CHECK_MS = 95_000;

/** The brand a brief is for. The invented ones stand behind all their lines; the account's own is the one kept with the version. */
function brandOf(brief: EvalBrief, version: VersionRow): { kit: BrandKit | null; proofs: BrandProof[] } {
  if (brief.brand !== "own") {
    const kit = EVAL_KITS[brief.brand]();
    return { kit, proofs: mergeProofs(kit, null) };
  }
  return { kit: coerceBrandKit(version.kit), proofs: version.proofs };
}

/** The finished ad in every size, as it looks today. */
async function photograph(variant: GeneratedVariant, kit: BrandKit | null, userId: string): Promise<EvalPicture[]> {
  const spec = adSpec(variant, kit);
  return Promise.all((variant.formats ?? [variant.format]).map(async (format) => {
    const { png } = await drawAd({ spec, size: format, userId, title: variant.headline });
    const key = `${ownerPrefix(userId)}eval-${randomUUID()}.webp`;
    const bytes = await sharp(png).webp({ quality: 92 }).toBuffer();
    await (supabaseConfigured() ? saveRemoteMedia(key, bytes) : saveLocalMedia(key, bytes));
    return { formatId: format.id, key, width: format.width, height: format.height };
  }));
}

const same = (a: GeneratedVariant, b: GeneratedVariant, kit: BrandKit | null) => JSON.stringify(adSpec(a, kit)) === JSON.stringify(adSpec(b, kit));

/**
 * Makes the ads of one brief the way the app does, and keeps them as they were before the check and after it. So one paid
 * run compares both. `refs` are the ads an earlier version followed for this brief; without them the library is asked.
 */
/** The models a version was started with, where they differ from the defaults. */
function choiceOf(version: VersionRow) {
  try {
    return readChoice(JSON.parse(version.models.choice ?? "{}"));
  } catch {
    return {};
  }
}

export function makeBrief(input: { version: VersionRow; brief: EvalBrief; refs: string[]; userId: string; /** A whole set, as the app makes one, where the tester asks for it: some things only show in a set of four. */ ads?: number }): Promise<EvalAdRow[]> {
  return withModels(choiceOf(input.version), () => makeWith(input));
}

async function makeWith(input: { version: VersionRow; brief: EvalBrief; refs: string[]; userId: string; ads?: number }): Promise<EvalAdRow[]> {
  const { version, brief, userId } = input;
  const count = input.ads === 4 ? 4 : ADS_PER_BRIEF;
  const { kit, proofs } = brandOf(brief, version);
  const formats = brief.formats.map(formatById);
  const kept = input.refs.length ? await pickedStarts(userId, input.refs) : null;
  const { references, words } = kept?.references.length
    ? kept
    : await libraryStarts({ brief: brief.text, kit, stock: stockOf(kit, proofs), format: formats[0], request: { goal: null, archetypeNo: brief.type }, count, seed: brief.id });
  const refs = references.map((item) => item.id);
  const guard = guardFor(words, kit, brief.text);
  const keepImage = (url: string) => keepPicture(userId, url);

  const started = Date.now();
  const made: { variant: GeneratedVariant; slot: number; ms: number }[] = [];
  const { spend } = await metered(async () => {
    for await (const event of streamBuild({ brief: brief.text, kit, proofs, formats, count, runId: `eval-${Date.now().toString(36)}`, references, tightness: "match", archetypeNo: brief.type, found: true, guard, keepImage })) {
      if (event.phase === "done" && event.variant) made.push({ variant: event.variant, slot: event.index, ms: Date.now() - started });
    }
  });
  if (!made.length) throw new Error("No ad came back.");
  // The brand's own lines stand in when no model answers. They say nothing about the version.
  if (process.env.NODE_ENV === "production" && made.some((item) => item.variant.providers.copy === "mock")) throw new Error("The copy model did not answer.");

  const rows = await Promise.all(made.map(async ({ variant, slot, ms }): Promise<EvalAdRow[]> => {
    const followed = references.length ? references[slot % references.length] : null;
    const source = followed ? words.find((item) => item.company === followed.company) ?? words[0] : undefined;
    const picture = followed?.storageKey ? await storedPicture({ storageKey: followed.storageKey }).catch(() => null) : null;
    const checked = await metered(() => inspectAd({ variant, kit, proofs, brief: brief.text, guard, userId, follows: source ? { picture: picture?.bytes ?? null, source } : null, keepImage, budgetMs: CHECK_MS }));
    // Only now, so the time of the check is the time a person waits for it.
    const before = await photograph(variant, kit, userId);
    const { check, variant: after } = checked.value;
    const row = (arm: EvalAdRow["arm"], ad: GeneratedVariant, pictures: EvalPicture[]): EvalAdRow => ({
      id: randomUUID(), version_id: version.id, user_id: userId, brief_id: brief.id, slot, arm, held: !check.passed, pictures, refs,
      variant: ad, notes: [...check.notes, ...(check.scores ? [`Marks: ${Object.entries(check.scores).map(([name, mark]) => `${name} ${mark}`).join(", ")}.`] : [])], ...costs(spend, checked.spend, made.length), ms_made: ms, ms_check: check.ms,
      rating: null, comment: null, rated_at: null, created_at: new Date().toISOString(),
    });
    if (check.passed && same(variant, after, kit)) return [row("both", after, before)];
    return check.passed ? [row("plain", variant, before), row("checked", after, await photograph(after, kit, userId))] : [row("plain", variant, before)];
  }));
  return rows.flat();
}

/** What one ad cost: its share of the run, and its own check. */
function costs(run: Spend, check: Spend, ads: number) {
  return { usd_made: run.usd / ads, usd_check: check.usd, unpriced: [...new Set([...run.unpriced, ...check.unpriced])] };
}
