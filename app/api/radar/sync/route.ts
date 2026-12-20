import { NextResponse } from "next/server";
import { tooMany } from "@/lib/rate-limit";
import { radarActor } from "@/lib/radar/access";
import { radarProvider } from "@/lib/radar/provider";
import { collectRuns, competitorById, listWatched, openRuns, shouldSync, startSync } from "@/lib/radar/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST { competitorId? } reads a competitor's ads again (Refresh), at most once a day per company.
 * Without an id it reads every watched competitor whose ads are a week old.
 */
export async function POST(request: Request) {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`radar-sync:${actor.userId}`, 10, 60_000)) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const provider = radarProvider();
  if (!provider.configured()) return NextResponse.json({ error: "Reading ads is not set up yet (APIFY_TOKEN).", sync: "unconfigured" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { competitorId?: unknown };
  const watched = await listWatched(actor.userId);
  const force = typeof body.competitorId === "string";
  const targets = force ? watched.filter((item) => item.id === body.competitorId) : watched;
  if (force && !targets.length) return NextResponse.json({ error: "You do not watch that competitor." }, { status: 404 });
  const running = new Set((await openRuns(targets.map((item) => item.id))).map((run) => run.competitor_id));
  let started = 0;
  let waiting = 0;
  for (const item of targets) {
    const row = await competitorById(item.id);
    if (!row) continue;
    // A competitor left "syncing" without an open run (a crashed request) can start again.
    const state = row.sync_status === "syncing" && !running.has(row.id) ? { ...row, sync_status: "error" as const } : row;
    if (!shouldSync(state, force)) {
      waiting += 1;
      continue;
    }
    await startSync(provider, row).then(() => { started += 1; }, () => undefined);
  }
  if (force && !started) {
    return NextResponse.json({ error: "Read less than a day ago. Refresh works once a day.", competitors: await listWatched(actor.userId) }, { status: 429 });
  }
  return NextResponse.json({ started, waiting, competitors: await listWatched(actor.userId) });
}

/** GET collects finished runs into the radar. The page asks while a competitor is being read. */
export async function GET() {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`radar-collect:${actor.userId}`, 30, 60_000)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const watched = await listWatched(actor.userId);
  const provider = radarProvider();
  const result = provider.configured()
    ? await collectRuns(provider, watched.map((item) => item.id))
    : { pending: 0, stored: 0 };
  return NextResponse.json({ ...result, competitors: result.stored ? await listWatched(actor.userId) : watched });
}
