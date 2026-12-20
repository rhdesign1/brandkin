import { NextResponse } from "next/server";
import { tooMany } from "@/lib/rate-limit";
import { radarActor } from "@/lib/radar/access";
import { confirmInKit, watchKitCompetitors, type KitCompany } from "@/lib/radar/import";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function companies(value: unknown): KitCompany[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 24)
    .map((item) => {
      const raw = item as { name?: unknown; domain?: unknown };
      const name = typeof raw?.name === "string" ? raw.name.trim().slice(0, 80) : "";
      const domain = typeof raw?.domain === "string" && raw.domain.trim() ? raw.domain.trim().toLowerCase().slice(0, 120) : null;
      return { name, domain };
    })
    .filter((item) => item.name);
}

/**
 * POST { companies } watches the competitors the person confirmed in onboarding, for a kit that reached
 * the radar before onboarding started watching them itself (or that lives only in this browser).
 */
export async function POST(request: Request) {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`radar-import:${actor.userId}`, 3, 60_000)) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as { companies?: unknown };
  const list = companies(body.companies);
  if (!list.length) return NextResponse.json({ error: "No competitors to add." }, { status: 400 });
  const competitors = await watchKitCompetitors(actor.userId, actor.plan, list);
  await confirmInKit(actor.userId, list).catch(() => undefined);
  return NextResponse.json({ competitors });
}
