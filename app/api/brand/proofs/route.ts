import { NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { listProofs, readProof, saveProofs } from "@/lib/proof/store";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** What the person confirmed about their numbers, quotes and names. Null where nothing can be kept yet. */
export async function GET() {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  return NextResponse.json({ proofs: await listProofs(actor.userId) }, { headers: { "Cache-Control": "no-store" } });
}

/** Keeps one answer: the person stands behind this line or not, and where it comes from. */
export async function POST(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`brand-proofs:${actor.userId}`, 120, 60_000)) return NextResponse.json({ error: "Too many changes. Try again in a minute." }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as { proof?: unknown };
  const proof = readProof(body.proof);
  if (!proof) return NextResponse.json({ error: "There is nothing to confirm." }, { status: 400 });
  try {
    await saveProofs(actor.userId, [proof]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[proofs] not saved:", error);
    return NextResponse.json({ error: "That did not save. Try again." }, { status: 502 });
  }
}
