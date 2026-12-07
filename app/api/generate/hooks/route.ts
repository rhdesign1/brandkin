import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { suggestHooks } from "@/lib/generate/run";
import type { BrandKit } from "@/lib/generate/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { brief?: string; kit?: BrandKit | null };
  const brief = body.brief?.trim() || "";
  if (!brief) return NextResponse.json({ error: "Describe the ad first." }, { status: 400 });
  const result = await suggestHooks(brief, body.kit ?? null);
  return NextResponse.json(result);
}
