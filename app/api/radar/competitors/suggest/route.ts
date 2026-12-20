import { NextResponse } from "next/server";
import { countLibraryAds, suggestCompetitors } from "@/lib/generate/competitors";
import { loadBrandKit, saveBrandKit } from "@/lib/generate/store";
import type { Competitor } from "@/lib/generate/types";
import { tooMany } from "@/lib/rate-limit";
import { radarActor } from "@/lib/radar/access";
import { loadAds } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST suggests competitors for a brand kit that has none yet and keeps them on the kit, unconfirmed. */
export async function POST() {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`radar-suggest:${actor.userId}`, 4, 60_000)) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const kit = await loadBrandKit(actor.userId).catch(() => null);
  if (!kit) return NextResponse.json({ error: "Set up your brand first, then Adkin can suggest competitors." }, { status: 400 });
  const { competitors, provider } = await suggestCompetitors(kit);
  if (!competitors.length) {
    return NextResponse.json({ error: provider === "mock" ? "No copy model is set up to suggest competitors. Add your own." : "No suggestions came back. Add your own or try again." }, { status: 502 });
  }
  const { ads } = await loadAds();
  const counts = countLibraryAds(ads, competitors);
  const known = new Set((kit.business.competitors ?? []).map((item) => item.name.toLowerCase()));
  const fresh: Competitor[] = competitors.filter((item) => !known.has(item.name.toLowerCase())).map((item, index) => ({ ...item, libraryAds: counts[index] ?? 0 }));
  kit.business.competitors = [...(kit.business.competitors ?? []), ...fresh];
  await saveBrandKit(actor.userId, kit);
  return NextResponse.json({ suggestions: kit.business.competitors.filter((item) => item.state !== "rejected") });
}
