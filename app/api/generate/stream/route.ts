import { generationActor } from "@/lib/generate/access";
import { takeRun } from "@/lib/generate/quota";
import { eachVariant } from "@/lib/generate/run";
import { formatById, type BrandKit, type HookIdea } from "@/lib/generate/types";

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
  };
  const brief = body.brief?.trim() || "";
  const hook = body.hook;
  if (!brief || !hook?.hook) return Response.json({ error: "Pick a hook first." }, { status: 400 });
  const format = formatById(body.formatId || "meta-1-1");
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (value: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      send({ quota });
      try {
        for await (const variant of eachVariant({ brief, hook, format, kit: body.kit ?? null, count: 4, direction: body.direction })) {
          send({ variant });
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
