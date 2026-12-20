import { after, NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { extractBrandKit } from "@/lib/generate/extract";
import { kitFromFigma } from "@/lib/generate/figma";
import { mockKit } from "@/lib/generate/scrape";
import { shouldPersistBrandKit } from "@/lib/onboarding-path";
import { loadBrandKit, saveBrandKit } from "@/lib/generate/store";
import { confirmedCompetitors, watchKitCompetitors } from "@/lib/radar/import";
import { coerceBusiness, type BrandKit } from "@/lib/generate/types";

export const dynamic = "force-dynamic";
// Reading a site launches a browser, opens a few pages and asks a model; 60s was not enough on Vercel.
export const maxDuration = 300;

function asKit(value: unknown): BrandKit | null {
  if (!value || typeof value !== "object") return null;
  const kit = value as BrandKit;
  if (!kit.name?.trim() || (!kit.website?.trim() && !kit.figmaUrl?.trim())) return null;
  return {
    ...kit,
    name: kit.name.trim(),
    website: kit.website?.trim() || "",
    colors: Array.isArray(kit.colors) ? kit.colors.slice(0, 8) : [],
    fonts: Array.isArray(kit.fonts) ? kit.fonts.slice(0, 4) : [],
    buttons: Array.isArray(kit.buttons) ? kit.buttons.slice(0, 4) : [],
    logo: kit.logo ?? { primary: null, light: null, dark: null, icon: null },
    visual: kit.visual ?? { kind: "product-ui", notes: "", references: [] },
    notes: kit.notes ?? [],
    source: kit.source === "extracted" || kit.source === "figma" || kit.source === "scraped" ? kit.source : "mock",
    summaryProvider: kit.summaryProvider === "gemini" || kit.summaryProvider === "anthropic" ? kit.summaryProvider : "extracted",
    headlines: (kit.headlines ?? []).map(String).slice(0, 8),
    tagline: kit.tagline ?? "",
    ctas: (kit.ctas ?? []).map(String).slice(0, 6),
    audience: kit.audience ?? "",
    category: kit.category ?? "",
    claims: (kit.claims ?? []).map(String).slice(0, 6),
    proof: (kit.proof ?? []).map(String).slice(0, 6),
    pages: (kit.pages ?? []).map(String).slice(0, 4),
    business: coerceBusiness(kit.business),
  };
}

export async function GET() {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const kit = await loadBrandKit(actor.userId).catch(() => null);
  return NextResponse.json({ kit });
}

export async function POST(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { website?: string; figmaUrl?: string | null; kit?: BrandKit; preview?: boolean };
  const persist = shouldPersistBrandKit(body.preview);
  const edited = asKit(body.kit);
  if (edited) {
    edited.brandId = actor.userId === "local" ? edited.brandId || "local" : actor.userId;
    if (persist) await saveBrandKit(actor.userId, edited).catch(() => undefined);
    // Finishing onboarding starts the Competition Radar on the competitors the person confirmed,
    // so their ads are waiting by the time the radar is opened.
    const companies = confirmedCompetitors(edited);
    if (persist && edited.business.confirmedAt && companies.length) {
      after(() => watchKitCompetitors(actor.userId, actor.plan, companies).then(() => undefined, () => undefined));
    }
    return NextResponse.json({ kit: edited });
  }
  const website = body.website?.trim() || "";
  const figma = body.figmaUrl?.trim() || "";
  if (!website && !figma) return NextResponse.json({ error: "A website URL or a Figma file link is required." }, { status: 400 });
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (value: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      try {
        if (!website) {
          send({ stage: "Reading Figma styles" });
          const kit = await kitFromFigma(figma);
          kit.brandId = actor.userId === "local" ? kit.brandId : actor.userId;
          if (persist) await saveBrandKit(actor.userId, kit).catch(() => undefined);
          send({ kit });
          return;
        }
        for await (const event of extractBrandKit(website, figma || null)) {
          if ("kit" in event) {
            event.kit.brandId = actor.userId === "local" ? event.kit.brandId : actor.userId;
            if (!event.kit.name) event.kit.name = mockKit(website, null).name;
            if (persist) await saveBrandKit(actor.userId, event.kit).catch(() => undefined);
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
