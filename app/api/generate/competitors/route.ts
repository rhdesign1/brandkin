import { NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { countLibraryAds, domainName, suggestCompetitors } from "@/lib/generate/competitors";
import { coerceBrandKit, type Competitor } from "@/lib/generate/types";
import { tooMany } from "@/lib/rate-limit";
import { loadAds } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST { kit } suggests competitors for the brand and counts their ads in the library; with first: true only the four
 * closest, answered fast, to show while the whole list is on its way.
 * POST { add: "name or domain" } returns one competitor the person typed, with its library count.
 */
export async function POST(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { kit?: unknown; add?: string; first?: boolean };
  const { ads } = await loadAds();

  if (typeof body.add === "string") {
    const raw = body.add.trim().slice(0, 120);
    if (!raw) return NextResponse.json({ error: "Type a company name or website." }, { status: 400 });
    const looksLikeDomain = /^[\w-]+(\.[\w-]+)+(\/.*)?$/i.test(raw.replace(/^https?:\/\//, ""));
    const domain = looksLikeDomain ? raw.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "") : "";
    const name = looksLikeDomain ? domainName(domain) : raw;
    const [libraryAds] = countLibraryAds(ads, [{ name, domain }]);
    const competitor: Competitor = { name, domain, reason: "", state: "confirmed", origin: "added", libraryAds };
    return NextResponse.json({ competitor });
  }

  if (tooMany(`competitors:${actor.userId}`, 12, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }
  const kit = coerceBrandKit(body.kit);
  if (!kit) return NextResponse.json({ error: "A brand kit is required." }, { status: 400 });
  const { competitors, provider } = await suggestCompetitors(kit, body.first === true);
  const counts = countLibraryAds(ads, competitors);
  const withCounts: Competitor[] = competitors.map((item, index) => ({ ...item, libraryAds: counts[index] ?? 0 }));
  return NextResponse.json({ competitors: withCounts, provider });
}
