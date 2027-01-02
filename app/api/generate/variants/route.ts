import { generationActor } from "@/lib/generate/access";
import { keepVariant, loggedAd, logVariant, nextSlot } from "@/lib/generate/log";
import { sentVariant } from "@/lib/generate/sent-variant";
import type { AdCheck } from "@/lib/generate/types";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Ads a campaign set may add to a run at once. */
const MOST = 24;
const MAX_BYTES = 2_000_000;

type Sent = { generationId?: unknown; variantId?: unknown; variant?: unknown; variants?: unknown };

async function read(request: Request): Promise<Sent | null> {
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BYTES) return null;
  try {
    return JSON.parse(text) as Sent;
  } catch {
    return null;
  }
}

/** Keeps an ad as the person edited it. */
export async function PATCH(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const body = await read(request);
  const variant = sentVariant(body?.variant);
  if (!body || !variant) return Response.json({ error: "There is no ad to keep." }, { status: 400 });
  if (tooMany(`keep:${actor.userId}`, 120, 10 * 60_000)) return Response.json({ error: "Too many changes at once." }, { status: 429 });
  const variantId = String(body.variantId ?? "");
  const saved = await loggedAd(actor.userId, String(body.generationId ?? ""), variantId).catch(() => null);
  if (!saved) return Response.json({ stored: false });
  return Response.json({ stored: await keepVariant(variantId, variant, saved.output?.check as AdCheck | undefined) });
}

/** Adds the ads of a campaign set to the run they came from. */
export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const body = await read(request);
  const variants = (Array.isArray(body?.variants) ? body.variants : []).slice(0, MOST).map(sentVariant);
  if (!variants.length || variants.some((variant) => !variant)) return Response.json({ error: "There are no ads to keep." }, { status: 400 });
  if (tooMany(`keep:${actor.userId}`, 120, 10 * 60_000)) return Response.json({ error: "Too many changes at once." }, { status: 429 });
  const generationId = String(body?.generationId ?? "");
  const slot = await nextSlot(actor.userId, generationId).catch(() => null);
  if (slot === null) return Response.json({ ids: variants.map(() => null) });
  return Response.json({ ids: await Promise.all(variants.map((variant, index) => logVariant(generationId, slot + index, variant!))) });
}
