import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { tooMany } from "@/lib/rate-limit";
import { radarAdById, listWatched, radarStorage, saveStructure } from "@/lib/radar/store";
import { readAdStructure } from "@/lib/radar/structure";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST returns the structure of one competitor ad for Remix: archetype, hook type, layout and a
 * general visual approach. Read once, then kept. Never the brand, its wording, numbers or image.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await generationActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (!radarStorage()) return NextResponse.json({ error: "The radar needs Supabase." }, { status: 503 });
  if (tooMany(`radar-structure:${actor.userId}`, 20, 60_000)) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const { id } = await context.params;
  const found = await radarAdById(id);
  if (!found) return NextResponse.json({ error: "Unknown ad." }, { status: 404 });
  const watched = await listWatched(actor.userId);
  if (!watched.some((item) => item.id === found.ad.competitorId)) return NextResponse.json({ error: "Unknown ad." }, { status: 404 });
  if (found.structure) return NextResponse.json({ structure: found.structure });
  const structure = await readAdStructure(found.ad);
  await saveStructure(found.ad.id, structure).catch(() => undefined);
  return NextResponse.json({ structure });
}
