import { NextResponse } from "next/server";
import { tooMany } from "@/lib/rate-limit";
import { radarActor } from "@/lib/radar/access";
import { markKitCompetitor, parseCompetitorInput } from "@/lib/radar/kit";
import { radarProvider } from "@/lib/radar/provider";
import { competitorById, ensureCompetitor, listWatched, syncCompetitor, unwatchCompetitor, watchCompetitor } from "@/lib/radar/store";
import { competitorLimit } from "@/lib/radar/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST { query } watches a company the person typed (name, website or LinkedIn page).
 * POST { name, domain } watches a suggestion from the brand kit.
 * Watching starts reading its ads when the competitor has none recent.
 */
export async function POST(request: Request) {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`radar-watch:${actor.userId}`, 20, 60_000)) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as { query?: unknown; name?: unknown; domain?: unknown };
  const typed = typeof body.query === "string";
  const parsed = typed
    ? parseCompetitorInput(body.query as string)
    : typeof body.name === "string" && body.name.trim()
      ? { name: body.name.trim().slice(0, 80), domain: typeof body.domain === "string" && body.domain.trim() ? body.domain.trim().toLowerCase().slice(0, 120) : null, linkedinSlug: null }
      : null;
  if (!parsed) return NextResponse.json({ error: "Type a company name, website or LinkedIn page." }, { status: 400 });

  const watched = await listWatched(actor.userId);
  const limit = competitorLimit(actor.plan);
  const row = await ensureCompetitor(parsed);
  if (!watched.some((item) => item.id === row.id)) {
    if (watched.length >= limit) {
      return NextResponse.json({ error: `You watch ${watched.length}, the most on your plan. Remove one or upgrade to watch more.`, limit }, { status: 403 });
    }
    await watchCompetitor(actor.userId, row.id, typed ? "manual" : "brand_kit");
  }
  await markKitCompetitor(actor.userId, { name: row.name, domain: row.domain }, "confirmed").catch(() => undefined);

  const provider = radarProvider();
  let sync: "started" | "fresh" | "unconfigured" | "error" = "fresh";
  if (!provider.configured()) sync = "unconfigured";
  else {
    sync = await syncCompetitor(row, false).then((count) => (count ? "started" as const : "fresh" as const), () => "error" as const);
  }
  return NextResponse.json({ competitorId: row.id, sync, competitors: await listWatched(actor.userId) });
}

/** DELETE ?id= stops watching. The company's ads stay for anyone else who watches it. */
export async function DELETE(request: Request) {
  const actor = await radarActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Unknown competitor." }, { status: 400 });
  const row = await competitorById(id);
  await unwatchCompetitor(actor.userId, id);
  if (row) await markKitCompetitor(actor.userId, { name: row.name, domain: row.domain }, "suggested").catch(() => undefined);
  return NextResponse.json({ competitors: await listWatched(actor.userId) });
}
