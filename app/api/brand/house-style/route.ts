import { NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { ensureHouseStyle } from "@/lib/generate/house-read";
import { loadBrandKit } from "@/lib/generate/store";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * POST: the look of the brand's own ads. It is read again only when the ads it comes from have changed, so calling this
 * on every visit costs nothing; a new read measures the ads' grounds and shows a handful of them to a model once.
 */
export async function POST() {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`house-style:${actor.userId}`, 6, 60_000)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const kit = await loadBrandKit(actor.userId).catch(() => null);
  if (!kit) return NextResponse.json({ house: null });
  const house = await ensureHouseStyle(actor.userId, kit).catch((error) => { console.error("[house] read failed:", error); return kit.house ?? null; });
  return NextResponse.json({ house });
}
