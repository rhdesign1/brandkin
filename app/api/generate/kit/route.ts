import { after, NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { extractBrandKit, readSiteLook } from "@/lib/generate/extract";
import { kitFromFigma } from "@/lib/generate/figma";
import { fillProfile } from "@/lib/generate/fill-profile";
import { needsLook, withLook } from "@/lib/generate/look";
import { withLogoVersions } from "@/lib/generate/logo-versions";
import { asPaint } from "@/lib/generate/paint";
import { mockKit } from "@/lib/generate/scrape";
import { shouldPersistBrandKit } from "@/lib/onboarding-path";
import { ensureHouseStyle } from "@/lib/generate/house-read";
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
    paint: asPaint(kit.paint),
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
  const body = (await request.json().catch(() => ({}))) as { website?: string; figmaUrl?: string | null; kit?: BrandKit; preview?: boolean; refresh?: boolean; look?: boolean; logo?: string | null };
  const persist = shouldPersistBrandKit(body.preview);
  if (body.look) return lookAtSite(actor.userId, body.website?.trim() || "", typeof body.logo === "string" ? body.logo : null, persist);
  if (body.refresh) return refreshKit(actor.userId, asKit(body.kit), persist);
  const edited = asKit(body.kit);
  if (edited) {
    edited.brandId = actor.userId === "local" ? edited.brandId || "local" : actor.userId;
    // The look of the brand's own ads is the server's to keep: the browser's copy of it may be an older one.
    const stored = persist ? await loadBrandKit(actor.userId).catch(() => null) : null;
    if (stored) edited.house = stored.house;
    if (persist) await saveBrandKit(actor.userId, edited).catch(() => undefined);
    // The ads uploaded while setting up are read for their look once the setup is done; later ones are read from Brand > Ads.
    if (persist && edited.business.confirmedAt && !stored?.business.confirmedAt && edited.house === undefined) {
      after(() => ensureHouseStyle(actor.userId, edited).then(() => undefined, () => undefined));
    }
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

/**
 * Only the look of the brand's site, asked for by the pages themselves for kits from before Adkin read it. It goes into the
 * saved kit here, read again after the crawl, so nothing the person changed meanwhile is lost.
 */
async function lookAtSite(userId: string, website: string, logo: string | null, persist: boolean): Promise<Response> {
  const before = await loadBrandKit(userId).catch(() => null);
  const own = before ? before.logo.primary ?? before.logo.icon : logo;
  const look = await readSiteLook(before?.website || website, own ? { primary: own, light: null, dark: null, icon: null } : null).catch(() => null);
  if (!look) return NextResponse.json({ error: "The site could not be read." }, { status: 422 });
  const kit = await loadBrandKit(userId).catch(() => null);
  if (persist && kit && needsLook(kit)) await saveBrandKit(userId, withLook(kit, look)).catch(() => undefined);
  return NextResponse.json({ look });
}

/**
 * Reads the brand's site again and takes from it what a crawl reads better than a person types: the type and the
 * customer quotes, how the site paints, and the logo, colors, proof and a name an older crawl got wrong when the kit
 * lacks them. What the profile is still missing is filled in. Everything the person set or answered stays as it is.
 */
function refreshKit(userId: string, base: BrandKit | null, persist: boolean): Response {
  if (!base?.website) return NextResponse.json({ error: "The brand kit has no website to read." }, { status: 400 });
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (value: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      try {
        for await (const event of extractBrandKit(base.website, base.figmaUrl)) {
          if ("stage" in event || "error" in event) send(event);
          if (!("kit" in event)) continue;
          const fresh = event.kit;
          const own = base.logo?.primary ?? base.logo?.icon ?? null;
          // The kit's own logo keeps its place and gets its versions for dark and light grounds.
          const logo = own && own !== fresh.logo.primary ? await withLogoVersions({ ...base.logo, primary: own }) : fresh.logo;
          // An older crawl took the first part of the page title ("AI Customer Service Platform") as the name.
          const titleName = base.name.split(/\s+/).length > 3 && fresh.name && fresh.name !== base.name;
          const looked: BrandKit = {
            ...withLook(base, { colors: fresh.colors, buttons: fresh.buttons, logo, paint: fresh.paint ?? { style: "solid", gradients: [] } }),
            ...(titleName ? { name: fresh.name } : {}),
            fonts: fresh.fonts.length ? fresh.fonts : base.fonts,
            quotes: fresh.quotes ?? [],
            proof: base.proof.length ? base.proof : fresh.proof,
          };
          // What the profile still lacks (what you sell, to whom, the problem) is filled from the same reading.
          const merged = fillProfile(looked, fresh).kit;
          if (persist) await saveBrandKit(userId, merged).catch(() => undefined);
          send({ kit: merged });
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
