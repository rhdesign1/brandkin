import { NextResponse } from "next/server";
import { currentActor } from "@/lib/actor";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Temporary diagnostics from the browser, written to the runtime log. Signed-in people only, small and rate limited. */
export async function POST(request: Request) {
  const actor = await currentActor();
  if (!actor) return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  if (tooMany(`client-log:${actor.userId}`, 30, 60_000)) return NextResponse.json({ ok: false }, { status: 429 });
  const text = (await request.text().catch(() => "")).slice(0, 4000);
  console.warn(`[client-log] ${text}`);
  return NextResponse.json({ ok: true });
}
