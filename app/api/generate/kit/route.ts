import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { mockKit, scrapeBrandKit } from "@/lib/generate/scrape";
import { saveBrandKit } from "@/lib/generate/store";
import type { BrandKit } from "@/lib/generate/types";

export const dynamic = "force-dynamic";

function asKit(value: unknown): BrandKit | null {
  if (!value || typeof value !== "object") return null;
  const kit = value as BrandKit;
  if (!kit.name?.trim() || !kit.website?.trim()) return null;
  return {
    ...kit,
    name: kit.name.trim(),
    website: kit.website.trim(),
    colors: (kit.colors ?? []).map(String).slice(0, 6),
    fonts: (kit.fonts ?? []).map(String).slice(0, 4),
    screenshots: (kit.screenshots ?? []).map(String).slice(0, 4),
    notes: kit.notes ?? [],
    source: kit.source === "scraped" ? "scraped" : "mock",
  };
}

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { website?: string; figmaUrl?: string | null; kit?: BrandKit };
  const edited = asKit(body.kit);
  if (edited) {
    edited.brandId = actor.userId === "local" ? edited.brandId || "local" : actor.userId;
    await saveBrandKit(actor.userId, edited).catch(() => undefined);
    return NextResponse.json({ kit: edited });
  }
  const website = body.website?.trim() || "";
  if (!website) return NextResponse.json({ error: "A website URL is required." }, { status: 400 });
  const kit: BrandKit = await scrapeBrandKit(website, body.figmaUrl?.trim() || null);
  kit.brandId = actor.userId === "local" ? kit.brandId : actor.userId;
  if (!kit.name) kit.name = mockKit(website, null).name;
  await saveBrandKit(actor.userId, kit).catch(() => undefined);
  return NextResponse.json({ kit });
}
