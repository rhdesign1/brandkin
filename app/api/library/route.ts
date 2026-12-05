import { NextResponse } from "next/server";
import { currentActor } from "@/lib/actor";
import { defaultFilters, parseFilters } from "@/lib/filters";
import { capabilities } from "@/lib/plan";
import { tooMany } from "@/lib/rate-limit";
import { queryLibrary } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await currentActor();
  if (!actor) return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(`library:${actor.userId}:${ip}`, 60, 60_000)) {
    return NextResponse.json({ error: "Too many library requests." }, { status: 429 });
  }
  const url = new URL(request.url);
  const requested = parseFilters(url.searchParams);
  const caps = capabilities(actor.plan);
  const filters = caps.filters && caps.search ? requested : { ...defaultFilters(), page: requested.page };
  const result = await queryLibrary(filters, {
    counts: url.searchParams.get("counts") !== "0",
  });
  return NextResponse.json(result);
}
