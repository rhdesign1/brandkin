import { NextResponse } from "next/server";
import { currentActor } from "@/lib/actor";
import { issueApiKey, listApiKeys, revokeApiKey } from "@/lib/api-keys";
import { capabilities } from "@/lib/plan";

export const dynamic = "force-dynamic";

async function actorOrReject() {
  const actor = await currentActor();
  if (!actor) return { error: NextResponse.json({ error: "Sign in is required." }, { status: 401 }) };
  if (!capabilities(actor.plan).mcp) return { error: NextResponse.json({ error: "This plan cannot use the API." }, { status: 403 }) };
  return { actor };
}

export async function GET() {
  const gate = await actorOrReject();
  if ("error" in gate && gate.error) return gate.error;
  const keys = await listApiKeys(gate.actor!.userId);
  return NextResponse.json({
    keys: keys.map((key) => ({ id: key.id, name: key.name, prefix: key.prefix, revokedAt: key.revoked_at, createdAt: key.created_at })),
  });
}

export async function POST(request: Request) {
  const gate = await actorOrReject();
  if ("error" in gate && gate.error) return gate.error;
  const body = (await request.json().catch(() => ({}))) as { name?: string };
  const issued = await issueApiKey(gate.actor!.userId, body.name?.trim() || "Key");
  return NextResponse.json({
    secret: issued.secret,
    key: { id: issued.key.id, name: issued.key.name, prefix: issued.key.prefix },
  });
}

export async function DELETE(request: Request) {
  const gate = await actorOrReject();
  if ("error" in gate && gate.error) return gate.error;
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Key id is required." }, { status: 400 });
  await revokeApiKey(gate.actor!.userId, id);
  return NextResponse.json({ ok: true });
}
