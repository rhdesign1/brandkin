import { NextResponse } from "next/server";
import { generationActor } from "@/lib/generate/access";
import { extractBrandKit } from "@/lib/generate/extract";
import { mockKit } from "@/lib/generate/scrape";
import { saveBrandKit } from "@/lib/generate/store";
import type { BrandKit } from "@/lib/generate/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
    source: kit.source === "extracted" || kit.source === "scraped" ? kit.source : "mock",
    summaryProvider: kit.summaryProvider === "anthropic" ? "anthropic" : "extracted",
    palette: Array.isArray(kit.palette) ? kit.palette.slice(0, 8) : [],
    headlines: (kit.headlines ?? []).map(String).slice(0, 8),
    tagline: kit.tagline ?? "",
    ctas: (kit.ctas ?? []).map(String).slice(0, 6),
    audience: kit.audience ?? "",
    category: kit.category ?? "",
    claims: (kit.claims ?? []).map(String).slice(0, 6),
    proof: (kit.proof ?? []).map(String).slice(0, 6),
    pages: (kit.pages ?? []).map(String).slice(0, 4),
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
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (value: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      try {
        for await (const event of extractBrandKit(website, body.figmaUrl?.trim() || null)) {
          if ("kit" in event) {
            event.kit.brandId = actor.userId === "local" ? event.kit.brandId : actor.userId;
            if (!event.kit.name) event.kit.name = mockKit(website, null).name;
            await saveBrandKit(actor.userId, event.kit).catch(() => undefined);
          }
          send(event);
        }
      } catch (error) {
        send({ error: error instanceof Error ? error.message : "Could not read the site." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
