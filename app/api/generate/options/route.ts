import { generationActor } from "@/lib/generate/access";
import { quotaSnapshot } from "@/lib/generate/quota";
import { watchedCategory } from "@/lib/generate/competitor-refs";
import { gapsFor, stockOf } from "@/lib/generate/readiness";
import { goalById } from "@/lib/generate/references";
import { referenceOf } from "@/lib/generate/run";
import { libraryStarts } from "@/lib/generate/starts";
import { runKit } from "@/lib/generate/store";
import { tasteFor } from "@/lib/generate/taste-store";
import { AD_FORMATS, formatById } from "@/lib/generate/types";
import { proofsFor } from "@/lib/proof/store";
import { LEANS, tiltOf, type Lean } from "@/lib/radar/category";
import { FAMILIES } from "@/lib/render/families";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

/** How many ads are offered. The first ones are chosen until the person says otherwise. */
const OFFERED = 8;

/** Library ads a type may build on, and what the brand still lacks for it. Nothing is made and nothing is counted. */
export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { brief?: unknown; archetypeNo?: unknown; goal?: unknown; formatId?: unknown; seed?: unknown; kit?: unknown; lean?: unknown };
  const type = typeof body.archetypeNo === "number" && ARCHETYPE_FULL[body.archetypeNo] ? body.archetypeNo : null;
  if (type === null) return Response.json({ error: "Choose an ad type first." }, { status: 400 });
  const brief = typeof body.brief === "string" ? body.brief.slice(0, 1200) : "";
  const kit = await runKit(actor.userId, body.kit);
  const [proofs, { category }, taste, quota] = await Promise.all([proofsFor(actor.userId, kit), watchedCategory(actor.userId, type), tasteFor(actor.userId), quotaSnapshot(actor.userId, actor.plan)]);
  const stock = stockOf(kit, proofs);
  const lean = LEANS.includes(body.lean as Lean) ? (body.lean as Lean) : null;
  const formatId = AD_FORMATS.find((format) => format.id === body.formatId)?.id ?? "meta-1-1";
  const goal = typeof body.goal === "string" && goalById(body.goal) ? body.goal : null;
  const { references } = await libraryStarts({ brief, kit, stock, format: formatById(formatId), request: { goal, archetypeNo: type }, tilt: tiltOf(category, lean), taste, count: OFFERED, seed: typeof body.seed === "string" ? body.seed.slice(0, 60) : `${brief}:${type}` });
  return Response.json({
    refs: references.filter((ref) => ref.archetypeNo === type).map((ref) => ({ ...referenceOf(ref), layout: FAMILIES[ref.family].label })),
    gaps: gapsFor(type, stock, brief),
    category,
    left: Math.max(0, quota.limit - quota.used),
  });
}
