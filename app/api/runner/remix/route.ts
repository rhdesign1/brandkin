import sharp from "sharp";
import { storedPicture } from "@/lib/blueprint/picture";
import { metered } from "@/lib/generate/cost";
import { inspectAd } from "@/lib/generate/inspect";
import { keepPicture } from "@/lib/generate/keep-picture";
import { planAds, streamBuild, type RunPlan } from "@/lib/generate/run";
import { guardFor, pickedStarts } from "@/lib/generate/starts";
import { runKit } from "@/lib/generate/store";
import { AD_FORMATS, coerceBrandKit, formatById, type GeneratedVariant } from "@/lib/generate/types";
import { mergeProofs } from "@/lib/proof/proofs";
import { proofsFor } from "@/lib/proof/store";
import { tooMany } from "@/lib/rate-limit";
import { adSpec, designOf } from "@/lib/render/design";
import { drawAd } from "@/lib/render/server";
import { runnerUser } from "@/lib/runner";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 280;

const CHECK_MS = 95_000;
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/**
 * For the tester: a Remix of one library ad, made the way the app makes it. The ad is read if nobody has read it, four ads
 * follow it, each is checked beside it, and every size comes back as a picture. It is paid for like any set, so only a few
 * can be asked for in an hour. No set is kept and nobody's brand is changed: a brand handed over is used for this run only.
 */
export async function POST(request: Request) {
  const userId = await runnerUser(request.headers);
  if (!userId) return new Response("Not found", { status: 404 });
  if (tooMany(`runner-remix:${userId}`, 4, 60 * 60_000)) return Response.json({ error: "Four remixes an hour." }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as { ref?: unknown; kit?: unknown; confirmed?: unknown; formats?: unknown };
  const ref = text(body.ref, 80);
  if (!ref) return Response.json({ error: "Name the ad to remix." }, { status: 400 });
  try {
    return await remix(userId, ref, body);
  } catch (error) {
    console.error("[runner] the remix failed:", error);
    return Response.json({ error: error instanceof Error ? error.message.slice(0, 300) : "The remix failed." }, { status: 500 });
  }
}

async function remix(userId: string, ref: string, body: { kit?: unknown; confirmed?: unknown; formats?: unknown }): Promise<Response> {
  const began = Date.now();
  const given = coerceBrandKit(body.kit);
  const kit = given ?? (await runKit(userId, null));
  if (!kit) return Response.json({ error: "No brand to make the ads for." }, { status: 400 });
  // A brand handed over stands behind the lines read from its site only where the tester says a person has confirmed them.
  const proofs = given ? mergeProofs(given, null).map((proof) => (body.confirmed === true ? { ...proof, verified: true } : proof)) : await proofsFor(userId, kit);
  const picked = await pickedStarts(userId, [ref]);
  const [reference] = picked.references;
  if (!reference) return Response.json({ error: "That ad is not in the library." }, { status: 404 });
  const readMs = Date.now() - began;
  const ids = (Array.isArray(body.formats) ? body.formats : []).filter((id): id is string => typeof id === "string" && AD_FORMATS.some((item) => item.id === id));
  const formats = (ids.length ? ids : ["meta-1-1", "meta-4-5", "meta-9-16", "li-1-2-1"]).map(formatById);
  const guard = guardFor(picked.words, kit, "");
  const keepImage = (url: string) => keepPicture(userId, url);
  const plan: RunPlan = { brief: "", kit, proofs, formats, count: 4, runId: `remix-${Date.now().toString(36)}`, references: [reference], tightness: "match", found: false, guard };
  const blueprint = reference.built.blueprint ?? null;
  const planned = planAds(plan).map((item) => ({ layout: item.layout, chart: Boolean(item.chart), places: Boolean(item.places), object: Boolean(item.object) }));

  const made: { variant: GeneratedVariant; slot: number; ms: number }[] = [];
  const started = Date.now();
  const run = await metered(async () => {
    for await (const event of streamBuild({ ...plan, startedAt: began, keepImage })) {
      if (event.phase === "done" && event.variant) made.push({ variant: event.variant, slot: event.index, ms: Date.now() - started });
    }
  });
  const followed = reference.storageKey ? await storedPicture({ storageKey: reference.storageKey }).catch(() => null) : null;
  const picture = async (variant: GeneratedVariant) => Promise.all((variant.formats ?? [variant.format]).map(async (format) => {
    const drawn = await drawAd({ spec: adSpec(variant, kit), size: format, userId, check: true, title: variant.headline });
    return { formatId: format.id, drawn: drawn.seen.drawn, issues: drawn.issues.map((issue) => `${issue.code}${issue.blocking ? "!" : ""}`), webp: (await sharp(drawn.png).resize({ width: 720 }).webp({ quality: 84 }).toBuffer()).toString("base64") };
  }));
  const ads = await Promise.all(made.sort((a, b) => a.slot - b.slot).map(async ({ variant, slot, ms }) => {
    const checked = await metered(() => inspectAd({ variant, kit, proofs, brief: "", guard, userId, follows: picked.words[0] ? { picture: followed?.bytes ?? null, source: picked.words[0] } : null, keepImage, budgetMs: CHECK_MS }));
    const after = checked.value.variant;
    const design = designOf(after);
    return {
      slot, ms,
      made: { headline: variant.headline, layout: variant.layout, chart: designOf(variant).extras.chart ?? null, places: Boolean(designOf(variant).layout) },
      shown: { headline: after.headline, body: after.body, cta: after.cta, layout: after.layout, chart: design.extras.chart ?? null, places: Boolean(design.layout), not: design.layout?.not ?? [], ground: design.params.ground, providers: after.providers },
      check: checked.value.check,
      usdCheck: checked.spend.usd,
      pictures: await picture(after),
    };
  }));
  return Response.json({
    ref,
    readMs,
    read: blueprint ? { archetypeNo: blueprint.archetypeNo, layoutCode: blueprint.layoutCode, visual: blueprint.visual.kind, zones: blueprint.zones.map((zone) => zone.role), aspect: blueprint.canvas.aspect, background: blueprint.canvas.background } : null,
    family: reference.family,
    planned,
    usdMade: run.spend.usd,
    unpriced: run.spend.unpriced,
    ms: Date.now() - began,
    ads,
  });
}
