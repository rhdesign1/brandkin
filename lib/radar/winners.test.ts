import assert from "node:assert/strict";
import { pickWinners, reachFloor, winnerScores, WINNER_FLOOR } from "@/lib/radar/winners";
import type { RadarAd } from "@/lib/radar/types";

function ad(id: string, over: Partial<RadarAd> = {}): RadarAd {
  return {
    id, competitorId: "c1", company: "Acme", platform: "linkedin", platformAdId: id, adLibraryUrl: null, format: "single_image",
    headline: `Headline ${id}`, introText: null, cta: null, mediaType: "image", mediaUrl: null, storageKey: `k/${id}`,
    width: null, height: null, firstSeen: null, lastSeen: null, runDays: null, isActive: null, impressions: null,
    impressionsByCountry: [], targeting: [], payer: null, fetchedAt: "2026-12-01T00:00:00Z", ...over,
  };
}

assert.equal(reachFloor("< 1k"), 0);
assert.equal(reachFloor("5k-10k"), 5000);
assert.equal(reachFloor("1M+"), 1_000_000);
assert.equal(reachFloor(""), null);
assert.equal(reachFloor(null), null);

const now = Date.parse("2026-12-21T00:00:00Z");
const long = ad("long", { runDays: 90, isActive: true, impressions: "100k-500k" });
const short = ad("short", { runDays: 2, isActive: false, impressions: "< 1k" });
const bare = ad("bare");
const scores = winnerScores([long, short, bare], now);
assert.ok(scores.get("long")!.score > scores.get("short")!.score, "a long, live, wide run outranks a short one");
assert.ok(scores.get("long")!.score >= 0.8);
assert.deepEqual(scores.get("long")!.reasons, ["Running 90 days", "still active", "100K+ impressions"]);
// No published signal is left out, not counted as zero: the bare ad scores only on its variants.
assert.equal(scores.get("bare")!.score, 0);

// Run length from first seen when the library gives no day count.
const seen = winnerScores([ad("seen", { firstSeen: "2026-12-11T00:00:00Z" })], now);
assert.equal(seen.get("seen")!.reasons[0], "Running 11 days");

// Variants of one message raise each other's score.
const a = ad("a", { headline: "Cut support time in half today", runDays: 10 });
const b = ad("b", { headline: "Cut support time in half today", runDays: 10 });
const c = ad("c", { headline: "Something else entirely", runDays: 10 });
const v = winnerScores([a, b, c], now);
assert.ok(v.get("a")!.score > v.get("c")!.score);
assert.ok(v.get("a")!.reasons.includes("2 variants"));

// Picks: above the floor, with a picture, one per message, at most two per competitor.
const picks = pickWinners([
  long,
  short,
  a, b, c,
  ad("nopic", { runDays: 90, isActive: true, storageKey: null }),
  ad("other", { competitorId: "c2", runDays: 60, isActive: true }),
], 4, { now });
const ids = picks.map((pick) => pick.ad.id);
assert.ok(!ids.includes("nopic"), "an ad without a stored picture is never picked");
assert.ok(!(ids.includes("a") && ids.includes("b")), "one ad per message");
assert.ok(ids.filter((id) => id !== "other").length <= 2, "two per competitor");
assert.ok(ids.includes("other"));
assert.ok(picks.every((pick) => pick.signal.score >= WINNER_FLOOR));

console.log("winners ok");
