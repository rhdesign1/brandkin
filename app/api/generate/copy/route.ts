import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { rewriteCopy } from "@/lib/generate/run";
import { runKit } from "@/lib/generate/store";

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
  const copy = await rewriteCopy(
    { headline: body.headline, body: body.body || "", cta: body.cta || "See the product" },
    await runKit(actor.userId, body.kit),
  );
  return NextResponse.json(copy);
}
