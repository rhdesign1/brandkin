import { currentActor } from "@/lib/actor";
import { BATCH_SIZE, collectBatch, NOW_SIZE, readNow, sendBatch } from "@/lib/blueprint/batch";
import { blueprintOverview, PILOT, SPOT_CHECK } from "@/lib/blueprint/overview";
import { readable, sampleAds, toRead } from "@/lib/blueprint/plan";
import { listBatches, listBlueprints, patchBlueprint, type BlueprintStatus } from "@/lib/blueprint/store";
import { claudeReady } from "@/lib/claude";
import { judgeReady } from "@/lib/generate/judge";
import { capabilities } from "@/lib/plan";
import { runnerUser } from "@/lib/runner";
import { readNewAds } from "@/lib/radar/read-new";
import { listWatched } from "@/lib/radar/store";
import { loadAds } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/** Competitors' ads read by one call; the page calls until none is left. */
const RADAR_AT_ONCE = 12;

const VERDICTS: Record<string, BlueprintStatus> = { correct: "verified", wrong: "wrong", reject: "rejected", undo: "extracted" };

async function admin(request: Request): Promise<{ userId: string; runner?: boolean } | null> {
  const runner = await runnerUser(request.headers);
  if (runner) return { userId: runner, runner: true };
  const actor = await currentActor();
  return actor && capabilities(actor.plan).inbox ? actor : null;
}

export async function GET(request: Request) {
  const actor = await admin(request);
  if (!actor) return Response.json({ error: "Admin plan is required." }, { status: 403 });
  return Response.json(await blueprintOverview(actor.userId));
}

/**
 * send: one batch of ads to read. Each call is paid for, so it happens only on a click that named the price.
 * radar: reads a few of the watched competitors' ads, for the same kind of click. collect: saves one finished batch. review: a person's verdict on one reading.
 */
export async function POST(request: Request) {
  const actor = await admin(request);
  if (!actor) return Response.json({ error: "Admin plan is required." }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { action?: string; scope?: string; id?: string; verdict?: string; note?: string; ids?: unknown };
  try {
    // A script may read a sample. A person's verdicts and the whole library stay with the person.
    if (actor.runner && (body.action === "review" || (body.action === "send" && body.scope !== "pilot" && body.scope !== "second" && body.scope !== "now"))) return Response.json({ error: "Admin plan is required." }, { status: 403 });
    // A few ads read at once, by whoever judges: a sample over all ad types, each call the next few of it. Or the next few of
    // the ads that were named, for reading just the ones something is waiting for.
    if (body.action === "send" && body.scope === "now") {
      if (!judgeReady()) return Response.json({ error: "No model is there to read the ads." }, { status: 503 });
      const [{ ads }, known] = await Promise.all([loadAds(), listBlueprints(true)]);
      const named = Array.isArray(body.ids) ? new Set(body.ids.filter((id): id is string => typeof id === "string").slice(0, 200)) : null;
      const unread = toRead(ads, known, new Set());
      // A named ad is read again as long as no reading of it stands, however often it failed before.
      const next = named ? ads.filter((ad) => named.has(ad.id) && (!known.has(ad.id) || known.get(ad.id)?.status === "failed")).slice(0, NOW_SIZE) : sampleAds(unread, NOW_SIZE);
      if (!next.length) return Response.json({ ok: 0, failed: 0, usd: 0, by: null, vectors: false, problems: [], asked: [] });
      return Response.json({ ...(await readNow(next, known)), asked: next.map((ad) => ad.id) });
    }
    if (body.action === "review") {
      const status = VERDICTS[body.verdict ?? ""];
      if (!status || typeof body.id !== "string") return Response.json({ error: "Unknown verdict." }, { status: 400 });
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 600) : "";
      await patchBlueprint(body.id, { status, review_note: note || null, reviewed_by: actor.userId, reviewed_at: status === "extracted" ? null : new Date().toISOString() });
      return Response.json({ ok: true });
    }
    if (!claudeReady()) return Response.json({ error: "ANTHROPIC_API_KEY is not set." }, { status: 503 });
    if (body.action === "radar") return Response.json(await readNewAds(await listWatched(actor.userId), RADAR_AT_ONCE));
    const [{ ads }, known, batches] = await Promise.all([loadAds(), listBlueprints(true), listBatches()]);
    const running = batches.filter((batch) => batch.status === "running");

    if (body.action === "collect") {
      // Oldest first: the first to be sent is the first to be done.
      for (const batch of [...running].reverse()) {
        const result = await collectBatch(batch, ads, known);
        if (result) return Response.json({ collected: result, running: running.length - 1 });
      }
      return Response.json({ collected: null, running: running.length });
    }

    if (body.action === "send") {
      const waiting = (pass: string) => new Set(running.filter((batch) => batch.pass === pass).flatMap((batch) => batch.ad_ids));
      if (body.scope === "second") {
        const twice = waiting("second");
        const next = sampleAds(readable(ads).filter((ad) => known.get(ad.id)?.blueprint), SPOT_CHECK).filter((ad) => !known.get(ad.id)?.second_blueprint && !twice.has(ad.id));
        const sent = await sendBatch(next, "second", actor.userId);
        return Response.json({ ...sent, left: Math.max(0, next.length - BATCH_SIZE) });
      }
      const next = toRead(ads, known, waiting("first"));
      const picked = body.scope === "pilot" ? sampleAds(next, PILOT) : next;
      const sent = await sendBatch(picked, "first", actor.userId);
      return Response.json({ ...sent, left: Math.max(0, picked.length - BATCH_SIZE) });
    }
    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("[blueprints]", error);
    return Response.json({ error: error instanceof Error ? error.message.slice(0, 300) : "That did not work." }, { status: 500 });
  }
}
