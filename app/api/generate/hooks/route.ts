import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { clarify, suggestHooks } from "@/lib/generate/run";
import { runKit } from "@/lib/generate/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { brief?: string; kit?: unknown; mode?: string };
  const brief = body.brief?.trim() || "";
  if (!brief) return NextResponse.json({ error: "Describe the ad first." }, { status: 400 });
  const kit = await runKit(actor.userId, body.kit);
  if (body.mode === "clarify") return NextResponse.json(await clarify(brief, kit));
  const result = await suggestHooks(brief, kit);
  return NextResponse.json(result);
}
