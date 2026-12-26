import { NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { historySets } from "@/lib/generate/history";
import { loadHistory } from "@/lib/generate/log";

export const dynamic = "force-dynamic";

/** The signed-in person's latest runs, so Recents and the bell show their ads in any browser. */
export async function GET() {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  return NextResponse.json({ sets: historySets(await loadHistory(actor.userId, 12)) }, { headers: { "cache-control": "no-store" } });
}
