import { generationActor } from "@/lib/generate/access";
import { pickedRadarReferences } from "@/lib/generate/competitor-refs";
import { keepPicture } from "@/lib/generate/keep-picture";
import { isAdLayout } from "@/lib/generate/layouts";
import { finishGeneration, logVariant, startGeneration } from "@/lib/generate/log";
import { takeRun } from "@/lib/generate/quota";
import { goalById, pickReferences, toReference, type AdRequest, type ReferenceAd } from "@/lib/generate/references";
import { adPrompt, planAds, referenceOf, streamBuild, type RunPlan } from "@/lib/generate/run";
import { hasSource, PICK_A_START } from "@/lib/generate/run-source";
import { runKit } from "@/lib/generate/store";
import { mergeStyle, readStyle, readUploads, uploadReference } from "@/lib/generate/style-read";
import { defaultFilters } from "@/lib/filters";
import { canOpenAd } from "@/lib/search";
import { loadAds } from "@/lib/store";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import { AD_FORMATS, formatById } from "@/lib/generate/types";

const COUNT = 4;

function clip(value: unknown, max = 400): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

function texts(value: unknown, max: number): string[] {
  return (Array.isArray(value) ? value : []).slice(0, 8).flatMap((item) => clip(item, max) ?? []);
}

function readRequest(value: { goal?: unknown; archetypeNo?: unknown } | undefined): AdRequest {
  const goal = typeof value?.goal === "string" && goalById(value.goal) ? value.goal : null;
  const number = typeof value?.archetypeNo === "number" ? Math.round(value.archetypeNo) : NaN;
  return { goal, archetypeNo: ARCHETYPE_FULL[number] ? number : null };
}

/** Ads the person picked, each lending its structure: library ids, and `radar-<id>` for competitors' ads. In the picked order. */
async function pickedReferences(userId: string, ids: string[]): Promise<ReferenceAd[]> {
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
  const body = (await request.json().catch(() => ({}))) as {
    /** What the person asked for, in their words. */
    brief?: unknown;
    formatIds?: unknown;
    direction?: unknown;
    /** One to four ads to build on. Their structure is read here, never taken from the browser. */
    from?: unknown;
    /** How close to stay to a single one of them. */
    tightness?: unknown;
    request?: { goal?: unknown; archetypeNo?: unknown };
    /** A follow-up keeps the messages (headlines) and the layouts of the ads it changes. */
    messages?: unknown;
    layouts?: unknown;
    /** Read from the ads the person uploaded: their style, and how each is built. */
    style?: unknown;
    uploads?: unknown;
    /** Only counts where no kit is saved for the account. */
    kit?: unknown;
  };
  const ask = readRequest(body.request);
  const ids = [...new Set(texts(body.from, 80))].slice(0, COUNT);
  const uploads = ids.length ? [] : readUploads(body.uploads);
  const direction = clip(body.direction, 40);
  if (!hasSource({ archetypeNo: ask.archetypeNo, from: ids, uploads: uploads.length })) return Response.json({ error: PICK_A_START, code: "needs_type" }, { status: 400 });

  const [saved, picked] = await Promise.all([runKit(actor.userId, body.kit), pickedReferences(actor.userId, ids)]);
  if (ids.length && !picked.length && ask.archetypeNo == null) return Response.json({ error: "That ad is not available any more. Pick another one to build on." }, { status: 404 });
  const quota = takeRun(actor.userId, actor.plan);
  if (!quota.ok) return Response.json({ error: `You have used all ${quota.limit} runs for today. You can make more ads tomorrow.`, quota }, { status: 429 });

  const kit = saved && { ...saved, visual: mergeStyle(saved.visual, readStyle(body.style)) };
  const formats = [...new Set(texts(body.formatIds, 20))].filter((id) => AD_FORMATS.some((item) => item.id === id)).map(formatById);
  if (!formats.length) formats.push(formatById("meta-1-1"));
  const said = clip(body.brief, 1200) ?? "";
  const runId = Date.now().toString(36);
  const own = [...picked, ...uploads.slice(0, COUNT).map(uploadReference)];
  // Without ads of the person's choice, a type builds on the library's best ads of that type.
  const references = own.length ? own : pickReferences((await loadAds()).ads, { brief: said, kit, format: formats[0], request: ask, count: COUNT, seed: `${said}:${runId}` });
  const layouts = texts(body.layouts, 20).filter(isAdLayout).slice(0, COUNT);
  const plan: RunPlan = {
    brief: ask.goal ? `${said.replace(/[.\s]+$/, "")}${said ? ". " : ""}Goal: ${goalById(ask.goal)?.label}` : said,
    kit,
    formats,
    count: COUNT,
    runId,
    references,
    tightness: body.tightness === "closer" || body.tightness === "looser" ? body.tightness : "match",
    archetypeNo: ask.archetypeNo,
    layouts: layouts.length ? layouts : direction === "stat" ? ["stat"] : [],
    messages: texts(body.messages, 240).slice(0, COUNT),
    direction,
  };
  const [first] = planAds(plan);
  const shown = references.filter((reference) => reference.company);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (value: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      send({ quota });
      try {
        const generationId = await startGeneration({
          userId: actor.userId,
          brief: said,
          referenceAdId: picked.length === 1 ? ids[0] : null,
          archetypeNo: first.archetypeNo,
          hook: plan.messages?.[0] ?? first.reference?.hookType ?? null,
          kit,
          prompt: adPrompt(plan, first, 0, COUNT),
        });
        if (generationId) send({ generationId });
        if (shown.length) send({ references: shown.map(referenceOf) });
        const made: { copy: string; image: string }[] = [];
        for await (const event of streamBuild({ ...plan, keepImage: (url) => keepPicture(actor.userId, url) })) {
          if (event.phase === "done" && event.variant) made.push(event.variant.providers);
          if (event.phase === "done" && event.variant && generationId) {
            const logId = await logVariant(generationId, event.index, event.variant);
            send({ ...event, variant: { ...event.variant, generationId, logId: logId ?? undefined } });
          } else {
            send(event);
          }
        }
        if (generationId) await finishGeneration(generationId, made);
      } catch (error) {
        send({ error: error instanceof Error ? error.message : "Could not generate." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
