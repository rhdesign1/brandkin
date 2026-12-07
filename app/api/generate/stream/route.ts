import { generationActor } from "@/lib/generate/access";
import { logVariant, startGeneration } from "@/lib/generate/log";
import { takeRun } from "@/lib/generate/quota";
import { streamBuild } from "@/lib/generate/run";
import { structureBrief, type AdStructure, type Tightness } from "@/lib/generate/structure";
import { formatById, type BrandKit, type HookIdea } from "@/lib/generate/types";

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

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const quota = takeRun(actor.userId, actor.plan);
  if (!quota.ok) return Response.json({ error: `Daily generation quota is used (${quota.used}/${quota.limit}).`, quota }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as {
    brief?: string;
    kit?: BrandKit | null;
    hook?: HookIdea;
    formatId?: string;
    direction?: string;
    structure?: unknown;
  };
  const structure = readStructure(body.structure);
  const brief = structure ? structureBrief(structure) : (body.brief?.trim() || "");
  const hook = structure
    ? { ...body.hook, id: body.hook?.id || "similar", hook: structure.hookType || "direct", archetypeNo: structure.archetypeNo ?? body.hook?.archetypeNo ?? 1, archetype: body.hook?.archetype || "Reference layout", example: null }
    : body.hook;
  if (!brief || !hook?.hook) return Response.json({ error: "Pick a hook first." }, { status: 400 });
  const format = formatById(body.formatId || "meta-1-1");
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
          kit: body.kit ?? null,
          prompt: brief,
        });
        if (generationId) send({ generationId });
        for await (const event of streamBuild({ brief, hook, format, kit: body.kit ?? null, count: 4, direction: structure ? undefined : body.direction, structure })) {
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
