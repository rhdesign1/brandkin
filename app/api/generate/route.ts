import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { takeRun } from "@/lib/generate/quota";
import { buildVariants } from "@/lib/generate/run";
import { archetypeHtml } from "@/lib/generate/templates";
import { formatById, type BrandKit, type HookIdea } from "@/lib/generate/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const quota = takeRun(actor.userId, actor.plan);
  if (!quota.ok) return NextResponse.json({ error: `You have used all ${quota.limit} runs for today. You can make more ads tomorrow.`, quota }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as {
    brief?: string;
    kit?: BrandKit | null;
    hook?: HookIdea;
    formatId?: string;
  };
  const brief = body.brief?.trim() || "";
  const hook = body.hook;
  if (!brief || !hook?.hook) return NextResponse.json({ error: "Pick a hook first." }, { status: 400 });
  const format = formatById(body.formatId || "meta-1-1");
  const variants = await buildVariants({ brief, hook, format, kit: body.kit ?? null, count: 6 });
  return NextResponse.json({
    quota,
    variants: variants.map((variant) => ({ ...variant, html: archetypeHtml({ ...variant, copy: variant }) })),
  });
}
