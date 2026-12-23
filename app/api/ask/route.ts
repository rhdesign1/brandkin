import { NextResponse } from "next/server";
import { askPrompt, ASK_SYSTEM, cleanBrief, competitorCandidates, libraryCandidates, mockAnswer, readAnswer, wantsCopy } from "@/lib/ask/prompt";
import { askLimit, type AskAnswer, type AskTurn } from "@/lib/ask/types";
import { defaultFilters } from "@/lib/filters";
import { signedInActor } from "@/lib/generate/access";
import { composeText, copyBackend } from "@/lib/generate/providers";
import { loadBrandKit } from "@/lib/generate/store";
import { coerceBrandKit } from "@/lib/generate/types";
import { capabilities } from "@/lib/plan";
import { listRadarAds, listWatched, radarStorage } from "@/lib/radar/store";
import type { RadarAd, RadarCompetitor } from "@/lib/radar/types";
import { tooMany } from "@/lib/rate-limit";
import { matches } from "@/lib/search";
import { loadAds } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY = 24 * 60 * 60 * 1000;

function readTurns(value: unknown): AskTurn[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-9).flatMap((item): AskTurn[] => {
    const row = item as Partial<AskTurn> | null;
    if (!row || typeof row.text !== "string" || !row.text.trim() || (row.role !== "user" && row.role !== "adkin")) return [];
    return [{
      role: row.role,
      text: row.text.trim().slice(0, 1500),
      ads: Array.isArray(row.ads) ? row.ads.filter((id): id is string => typeof id === "string").slice(0, 5) : [],
      vote: row.vote === "down" ? "down" : null,
    }];
  });
}

async function radarOf(userId: string): Promise<{ competitors: RadarCompetitor[]; ads: RadarAd[] }> {
  if (!radarStorage()) return { competitors: [], ads: [] };
  const competitors = await listWatched(userId);
  return { competitors, ads: competitors.length ? await listRadarAds(competitors) : [] };
}

/**
 * Answers one question about ads, the brand or the competitors. It reads only what this account may see and changes nothing;
 * when the person asked for ads, the answer says what to make and the chat starts the run.
 */
export async function POST(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { turns?: unknown; attached?: unknown; kit?: unknown };
  const turns = readTurns(body.turns);
  const question = turns.at(-1);
  if (question?.role !== "user") return NextResponse.json({ error: "Ask a question first." }, { status: 400 });
  if (tooMany(`ask:${actor.userId}`, 10, 60_000)) return NextResponse.json({ error: "That was a lot of questions at once. Wait a minute and ask again." }, { status: 429 });
  if (tooMany(`ask-day:${actor.userId}`, askLimit(actor.plan), DAY)) return NextResponse.json({ error: "You have used up today's questions. Ask again tomorrow." }, { status: 429 });

  const history = turns.slice(0, -1);
  // Ads from the last answers stay in reach, so "make it like the second one" still finds them.
  const attached = Array.isArray(body.attached) ? body.attached.filter((id): id is string => typeof id === "string").slice(0, 3) : [];
  const shown = history.flatMap((turn) => turn.ads ?? []).slice(-10);
  const [loaded, radar, savedKit] = await Promise.all([
    loadAds(),
    radarOf(actor.userId).catch((error) => { console.error("[ask] radar failed:", error); return { competitors: [], ads: [] }; }),
    loadBrandKit(actor.userId).catch(() => null),
  ]);
  const kit = savedKit ?? coerceBrandKit(body.kit);
  const filters = defaultFilters();
  const visible = loaded.ads.filter((ad) => matches(ad, filters));
  // The follow-up "and shorter?" means little alone, so the ranking also reads the question before it.
  const topic = [...history.filter((turn) => turn.role === "user").slice(-1).map((turn) => turn.text), question.text].join(" ");
  const pinned = [...attached, ...shown];
  const library = libraryCandidates(visible, { question: topic, kit, attached: pinned });
  const competitorAds = competitorCandidates(radar.ads, { question: topic, attached: pinned });
  const copy = wantsCopy(question.text);
  const make = capabilities(actor.plan).generate;
  const known = [...library, ...competitorAds];

  let raw: string | null;
  if (copyBackend() === "mock" && process.env.NODE_ENV !== "production") raw = mockAnswer(question.text, kit, library, competitorAds);
  else {
    const user = askPrompt({
      question: question.text,
      history,
      kit,
      library,
      librarySize: visible.length,
      competitors: radar.competitors.map((item) => ({ name: item.name, ads: radar.ads.filter((ad) => ad.competitorId === item.id).length })),
      competitorAds,
      attached,
      copy,
      make,
    });
    raw = (await composeText(ASK_SYSTEM, user, { json: true, thinking: "LOW", maxOutputTokens: 3000, timeoutMs: 45_000, task: copy ? "copy" : "read" })).text;
  }
  const answer = raw ? readAnswer(raw, known) : null;
  if (!answer) return NextResponse.json({ error: "Adkin could not answer just now. Try again." }, { status: 502 });
  const said = turns.filter((turn) => turn.role === "user").map((turn) => turn.text);
  const reply: AskAnswer = {
    title: answer.title,
    text: answer.text,
    after: answer.after,
    ads: answer.ads.map(({ id, company, thumb, href, why }) => ({ id, company, thumb, href, why })),
    make: answer.make && make,
    run: answer.run && make ? { ...answer.run, brief: cleanBrief(answer.run.brief, { companies: known.map((item) => item.company), kit, said }) || question.text.slice(0, 600) } : null,
  };
  return NextResponse.json(reply);
}
