import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { rewriteCopy } from "@/lib/generate/run";
import { runKit } from "@/lib/generate/store";
import { proofsFor } from "@/lib/proof/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as {
    headline?: string;
    body?: string;
    cta?: string;
    kit?: unknown;
  };
  if (!body.headline?.trim()) return NextResponse.json({ error: "A headline is required." }, { status: 400 });
  const kit = await runKit(actor.userId, body.kit);
  const copy = await rewriteCopy({ headline: body.headline, body: body.body || "", cta: body.cta || "" }, kit, await proofsFor(actor.userId, kit));
  return NextResponse.json(copy);
}
