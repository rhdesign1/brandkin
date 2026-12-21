import type { RadarAd } from "@/lib/radar/types";

/**
 * Which competitor ads are probably working. Ad libraries publish no spend, ROAS or hook rate for other companies' ads,
 * so the score reads the public signals that stand in for them:
 *
 * - how long the ad has run: nobody keeps paying for an ad that loses money, so a long run is the strongest sign;
 * - whether it still runs;
 * - how many people it reached, where the library publishes a range (LinkedIn, and Meta inside the EU);
 * - how many variants of the same message the company runs: a message they copy is a message they scale.
 *
 * A signal the library does not publish for an ad is left out of its score rather than counted as zero.
 */

export type WinnerSignal = { score: number; reasons: string[] };

const WEIGHTS = { run: 0.45, active: 0.2, reach: 0.2, variants: 0.15 };
/** A run this long counts in full. */
const FULL_RUN_DAYS = 90;
/** Reach this large counts in full. */
const FULL_REACH = 1_000_000;

const numberFormat = new Intl.NumberFormat("en", { notation: "compact" });

/** The low end of a published reach range: "< 1k" is 0, "5k-10k" is 5000, "1M+" is 1,000,000. */
export function reachFloor(range: string | null | undefined): number | null {
  const text = (range ?? "").toLowerCase().replace(/,/g, "").trim();
  if (!text) return null;
  if (text.startsWith("<")) return 0;
  const match = text.match(/(\d+(?:\.\d+)?)\s*([km])?/);
  if (!match) return null;
  const unit = match[2] === "m" ? 1_000_000 : match[2] === "k" ? 1_000 : 1;
  return Math.round(Number(match[1]) * unit);
}

/** The words of a headline, to tell variants of one message apart from different ads. */
function messageKey(ad: Pick<RadarAd, "headline" | "introText">): string {
  const text = (ad.headline || ad.introText || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return text.split(" ").slice(0, 8).join(" ");
}

function runDaysAt(ad: Pick<RadarAd, "runDays" | "firstSeen" | "lastSeen" | "isActive">, now: number): number | null {
  if (ad.runDays != null) return ad.runDays;
  if (!ad.firstSeen) return null;
  const start = Date.parse(ad.firstSeen);
  const end = ad.isActive === false && ad.lastSeen ? Date.parse(ad.lastSeen) : now;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.floor((end - start) / 86_400_000) + 1;
}

/** A score from 0 to 1 for every ad, with the plain reasons behind it. */
export function winnerScores(ads: RadarAd[], now = Date.now()): Map<string, WinnerSignal> {
  const variants = new Map<string, number>();
  for (const ad of ads) {
    const key = messageKey(ad);
    if (key) variants.set(`${ad.competitorId}|${key}`, (variants.get(`${ad.competitorId}|${key}`) ?? 0) + 1);
  }
  const scores = new Map<string, WinnerSignal>();
  for (const ad of ads) {
    const parts: { weight: number; value: number }[] = [];
    const reasons: string[] = [];
    const days = runDaysAt(ad, now);
    if (days != null) {
      parts.push({ weight: WEIGHTS.run, value: Math.min(1, Math.log(1 + days) / Math.log(1 + FULL_RUN_DAYS)) });
      reasons.push(`Running ${days} ${days === 1 ? "day" : "days"}`);
    }
    if (ad.isActive != null) {
      parts.push({ weight: WEIGHTS.active, value: ad.isActive ? 1 : 0 });
      if (ad.isActive) reasons.push("still active");
    }
    const reach = reachFloor(ad.impressions);
    if (reach != null) {
      parts.push({ weight: WEIGHTS.reach, value: Math.min(1, Math.log10(1 + reach) / Math.log10(1 + FULL_REACH)) });
      if (reach >= 1000) reasons.push(`${numberFormat.format(reach)}+ impressions`);
    }
    const key = messageKey(ad);
    const copies = key ? (variants.get(`${ad.competitorId}|${key}`) ?? 1) : 1;
    parts.push({ weight: WEIGHTS.variants, value: Math.min(1, (copies - 1) / 4) });
    if (copies > 1) reasons.push(`${copies} variants`);
    const weight = parts.reduce((sum, part) => sum + part.weight, 0);
    const score = weight ? parts.reduce((sum, part) => sum + part.weight * part.value, 0) / weight : 0;
    scores.set(ad.id, { score: Math.round(score * 1000) / 1000, reasons });
  }
  return scores;
}

/** Below this an ad is not called a winner, whatever its rank. */
export const WINNER_FLOOR = 0.3;

/**
 * The best ads to build on: highest score first, with a picture to show, a few per competitor so one company
 * does not fill the round, and one ad per message.
 */
export function pickWinners<T extends RadarAd>(ads: T[], count: number, options: { perCompetitor?: number; now?: number } = {}): { ad: T; signal: WinnerSignal }[] {
  const scores = winnerScores(ads, options.now);
  const perCompetitor = options.perCompetitor ?? 2;
  const ranked = ads
    .filter((ad) => ad.storageKey && (scores.get(ad.id)?.score ?? 0) >= WINNER_FLOOR)
    .sort((a, b) => (scores.get(b.id)?.score ?? 0) - (scores.get(a.id)?.score ?? 0));
  const taken: { ad: T; signal: WinnerSignal }[] = [];
  const byCompetitor = new Map<string, number>();
  const messages = new Set<string>();
  for (const ad of ranked) {
    if (taken.length >= count) break;
    if ((byCompetitor.get(ad.competitorId) ?? 0) >= perCompetitor) continue;
    const key = `${ad.competitorId}|${messageKey(ad)}`;
    if (messages.has(key)) continue;
    messages.add(key);
    byCompetitor.set(ad.competitorId, (byCompetitor.get(ad.competitorId) ?? 0) + 1);
    taken.push({ ad, signal: scores.get(ad.id) ?? { score: 0, reasons: [] } });
  }
  return taken;
}
