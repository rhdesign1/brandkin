import { NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { absorbSaved, listSaved, setSaved } from "@/lib/saved";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const ids = await listSaved(actor.userId).catch(() => []);
  return NextResponse.json({ ids });
}

export async function POST(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { adId?: unknown; saved?: unknown };
  if (typeof body.adId !== "string" || !body.adId.trim() || typeof body.saved !== "boolean") {
    return NextResponse.json({ error: "An ad and a saved flag are required." }, { status: 400 });
  }
  await setSaved(actor.userId, body.adId, body.saved).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

export async function PUT(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const local = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string") : [];
  const ids = await absorbSaved(actor.userId, local).catch(() => local);
  return NextResponse.json({ ids });
}
