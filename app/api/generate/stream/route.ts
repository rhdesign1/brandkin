import { generationActor } from "@/lib/generate/access";
import { logVariant, startGeneration } from "@/lib/generate/log";
import { takeRun } from "@/lib/generate/quota";
import { goalById, pickReferences, toReference, type AdRequest, type ReferenceAd } from "@/lib/generate/references";
import { competitorReferences, pickedRadarReferences, type CompetitorScan } from "@/lib/generate/competitor-refs";
import { referenceOf, streamBuild } from "@/lib/generate/run";
import { defaultFilters } from "@/lib/filters";
import { canOpenAd } from "@/lib/search";
import { getAd, loadAds } from "@/lib/store";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import { structureBrief, type AdStructure, type Tightness } from "@/lib/generate/structure";
import { AD_FORMATS, formatById, type BrandKit, type HookIdea } from "@/lib/generate/types";

function clip(value: unknown, max = 400): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

function readStructure(value: unknown): AdStructure | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const adId = clip(raw.adId, 80);
  if (!adId) return null;
  const archetypeNo = typeof raw.archetypeNo === "number" && raw.archetypeNo >= 1 && raw.archetypeNo <= 20 ? Math.round(raw.archetypeNo) : null;
  const tightness: Tightness = raw.tightness === "closer" || raw.tightness === "looser" ? raw.tightness : "match";
  return {
    adId,
    archetypeNo,
    layout: clip(raw.layout),
    hookType: clip(raw.hookType, 80),
    visualElements: clip(raw.visualElements),
    visualDescription: clip(raw.visualDescription),
    tightness,
  };
}

function readRequest(value: { goal?: unknown; archetypeNo?: unknown } | undefined): AdRequest {
  const goal = typeof value?.goal === "string" && goalById(value.goal) ? value.goal : null;
  const number = typeof value?.archetypeNo === "number" ? Math.round(value.archetypeNo) : NaN;
  return { goal, archetypeNo: ARCHETYPE_FULL[number] ? number : null };
}

/** Ads picked in Ask Adkin, each lending its structure: library ids, and `radar-<id>` for competitors' ads. In the picked order. */
async function pickedReferences(userId: string, value: unknown): Promise<ReferenceAd[]> {
  const ids = Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string"))].slice(0, 4) : [];
  if (!ids.length) return [];
  const radar = await pickedRadarReferences(userId, ids.filter((id) => id.startsWith("radar-")).map((id) => id.slice(6))).catch(() => []);
  const { ads } = await loadAds();
  return ids.flatMap((id): ReferenceAd[] => {
    if (id.startsWith("radar-")) return radar.filter((item) => item.id === id.slice(6));
    const ad = ads.find((item) => item.id === id);
    return ad && canOpenAd(ad, defaultFilters()) ? [toReference(ad)] : [];
  });
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const quota = takeRun(actor.userId, actor.plan);
  if (!quota.ok) return Response.json({ error: `You have used all ${quota.limit} runs for today. You can make more ads tomorrow.`, quota }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as {
    brief?: string;
    kit?: BrandKit | null;
    hook?: HookIdea;
    formatId?: string;
    formatIds?: unknown;
    direction?: string;
    structure?: unknown;
    note?: string;
    request?: { goal?: unknown; archetypeNo?: unknown };
    from?: unknown;
  };
  const structure = readStructure(body.structure);
  const note = clip(body.note, 600);
  const adRequest = readRequest(body.request);
  const brief = structure
    ? `${structureBrief(structure)}${note ? ` What the person asked for: ${note}.` : ""}`
    : (body.brief?.trim().slice(0, 1200) || "");
  const hook: HookIdea | undefined = structure
    ? { ...body.hook, id: body.hook?.id || "similar", hook: structure.hookType || "direct", archetypeNo: structure.archetypeNo ?? body.hook?.archetypeNo ?? 1, archetype: body.hook?.archetype || "Reference layout", example: null }
    : body.hook?.hook
      ? body.hook
      : brief
        ? { id: "library", hook: brief.slice(0, 160), archetypeNo: adRequest.archetypeNo ?? 1, archetype: ARCHETYPE_FULL[adRequest.archetypeNo ?? 1] ?? "Outcome scene", example: null }
        : undefined;
  if (!brief || !hook?.hook) return Response.json({ error: "Describe the ad first." }, { status: 400 });
  const formats = Array.isArray(body.formatIds)
    ? [...new Set(body.formatIds.filter((id): id is string => typeof id === "string" && AD_FORMATS.some((item) => item.id === id)))].slice(0, 4).map(formatById)
    : [];
  const format = formats[0] ?? formatById(body.formatId || "meta-1-1");
  const kit = body.kit ?? null;
  const runId = Date.now().toString(36);
  const basedOnAd = structure ? await getAd(structure.adId).catch(() => null) : null;
  // Free runs build on proven ads: first the competitors' ads that are working (up to three), then the library.
  const picked = structure || body.direction ? [] : await pickedReferences(actor.userId, body.from);
  const scan: CompetitorScan | null = structure || body.direction || picked.length
    ? null
    : await competitorReferences(actor.userId, 3).catch((error) => { console.error("[radar] winners failed:", error); return null; });
  const fromRadar = scan?.references ?? [];
  const references = structure || body.direction
    ? []
    // Four ads from the picked ones: with fewer than four, the first ones serve twice.
    : picked.length ? Array.from({ length: 4 }, (_, index) => picked[index % picked.length]) : [...fromRadar, ...pickReferences((await loadAds()).ads, { brief, kit, format, request: adRequest, count: 4 - fromRadar.length, seed: `${brief}:${runId}` })];
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (value: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      send({ quota });
      try {
        const generationId = await startGeneration({
          userId: actor.userId,
          brief,
          referenceAdId: structure?.adId ?? null,
          archetypeNo: structure?.archetypeNo ?? hook.archetypeNo,
          hook: structure?.hookType ?? hook.hook,
          kit,
          prompt: brief,
        });
        if (generationId) send({ generationId });
        if (scan?.scanned) send({ scan: { scanned: scan.scanned, competitors: scan.competitors, winners: fromRadar.length } });
        if (references.length) send({ references: [...new Set(references)].map(referenceOf) });
        for await (const event of streamBuild({
          brief: adRequest.goal ? `${brief} Goal: ${goalById(adRequest.goal)?.label}.` : brief,
          hook,
          format,
          formats,
          kit,
          count: 4,
          runId,
          direction: structure ? undefined : body.direction,
          structure,
          references,
          basedOn: basedOnAd ? referenceOf(basedOnAd) : null,
        })) {
          if (event.phase === "done" && event.variant && generationId) {
            const logId = await logVariant(generationId, event.index, event.variant);
            send({ ...event, variant: { ...event.variant, generationId, logId: logId ?? undefined } });
          } else {
            send(event);
          }
        }
      } catch (error) {
        send({ error: error instanceof Error ? error.message : "Could not generate." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
