import { NextResponse } from "next/server";
import { loadBrandKit } from "@/lib/generate/store";
import { tooMany } from "@/lib/rate-limit";
import { radarActor } from "@/lib/radar/access";
import { ownAds, readOwnAds } from "@/lib/radar/own";
import { radarProvider } from "@/lib/radar/provider";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET: the brand's own running ads as the radar holds them. While they are being read, it collects what has finished. */
export async function GET() {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`own-ads:${actor.userId}`, 40, 60_000)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const kit = await loadBrandKit(actor.userId).catch(() => null);
  return NextResponse.json(await ownAds(kit));
}

/** POST: read the brand's ads from the Meta Ad Library and LinkedIn. Costs a provider run per source, so only on the person's click, once a day. */
export async function POST() {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`own-ads-read:${actor.userId}`, 4, 60_000)) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  if (!radarProvider().configured()) return NextResponse.json({ error: "Reading ads is not set up yet." }, { status: 503 });
  const kit = await loadBrandKit(actor.userId).catch(() => null);
  if (!kit) return NextResponse.json({ error: "Set up your brand first." }, { status: 400 });
  try {
    return NextResponse.json(await readOwnAds(kit));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Your ads could not be read.";
    return NextResponse.json({ error: message.slice(0, 200) }, { status: /once a day/.test(message) ? 429 : 400 });
  }
}
