import { NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { publicSiteUrl } from "@/lib/generate/scrape";
import { loadBrandKit } from "@/lib/generate/store";
import { scanVisuals } from "@/lib/visuals/scan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Opens the site in a browser, fetches its pictures and has them read: a minute or two.
export const maxDuration = 300;

/**
 * Reads the pictures off the signed-in brand's own site: its product screens, photos and illustrations an ad could show.
 * They come back as suggestions; none is used in an ad until the person says yes to it. Runs only when the person asks.
 */
export async function POST() {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const kit = await loadBrandKit(actor.userId).catch(() => null);
  const website = kit?.website ? publicSiteUrl(kit.website)?.toString() : null;
  if (!kit || !website) return NextResponse.json({ error: "Add your website in Profile first." }, { status: 400 });
  try {
    const { assets, problem } = await scanVisuals(website, actor.userId, { company: kit.name.slice(0, 80), summary: kit.business.summary.slice(0, 400) });
    if (problem) console.error("[visuals]", problem);
    // A photo with words set into it never goes into an ad, so it is not offered.
    const usable = assets.filter((asset) => asset.kind === "screenshot" || !asset.bakedText);
    return NextResponse.json({ assets: usable, unread: Boolean(problem) && !usable.length });
  } catch (error) {
    console.error("[visuals]", error);
    return NextResponse.json({ error: "The site could not be read. Try again in a moment." }, { status: 500 });
  }
}
