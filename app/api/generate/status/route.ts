import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { providerStatus } from "@/lib/generate/providers";
import { quotaSnapshot } from "@/lib/generate/quota";
import { loadBrandKit } from "@/lib/generate/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await generationActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const quota = quotaSnapshot(actor.userId, actor.plan);
  const kit = await loadBrandKit(actor.userId).catch(() => null);
  return NextResponse.json({
    plan: actor.plan,
    quota,
    providers: providerStatus(),
    mock: providerStatus().missing.length > 0,
    kit,
  });
}
