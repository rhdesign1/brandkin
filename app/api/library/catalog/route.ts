import { NextResponse } from "next/server";
import { currentActor } from "@/lib/actor";
import { capabilities } from "@/lib/plan";
import { loadAds } from "@/lib/store";

export const dynamic = "force-dynamic";

/** The whole library, once, so later filter clicks can run in the browser. */
export async function GET() {
  const actor = await currentActor();
  if (!actor) return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  if (!capabilities(actor.plan).filters) return NextResponse.json({ error: "Filters are not on this plan." }, { status: 403 });
  const { ads, mode } = await loadAds();
  return NextResponse.json(
    { ads, mode },
    { headers: { "Cache-Control": "private, max-age=30" } },
  );
}
