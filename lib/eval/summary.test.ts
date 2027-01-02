import assert from "node:assert/strict";
import { BRIEFS, briefById, isLive, LIVE, TRIAL } from "@/lib/eval/briefs";
import { EVAL_KITS } from "@/lib/eval/brands";
import { evalFile } from "@/lib/eval/files";
import { apart, likely, resultOf, shuffleKey, type Rated } from "@/lib/eval/summary";
import { assetKey } from "@/lib/asset-src";
import { fitting, familiesFor, stockOf } from "@/lib/generate/readiness";
import { AD_FORMATS } from "@/lib/generate/types";
import { mergeProofs } from "@/lib/proof/proofs";

// The set: twenty briefs, three brands, every type and every size.
assert.equal(BRIEFS.length, 20);
assert.equal(new Set(BRIEFS.map((brief) => brief.id)).size, 20);
assert.deepEqual([...new Set(BRIEFS.map((brief) => brief.type))].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
assert.deepEqual([...new Set(BRIEFS.flatMap((brief) => brief.formats))].sort(), AD_FORMATS.map((format) => format.id).sort());
// Only briefs for a real brand are made and rated: the person's own. The two invented brands of the first set are out.
assert.deepEqual([...new Set(LIVE.map((brief) => brief.brand))], ["own"]);
assert.equal(LIVE.length, 8);
assert.ok(TRIAL.every((id) => { const brief = briefById(id); return brief && isLive(brief); }));

async function kits() {
  for (const [name, make] of Object.entries(EVAL_KITS)) {
    const kit = make();
    assert.ok(kit, name);
    const stock = stockOf(kit, mergeProofs(kit, null));
    // The invented brands can fill a layout of every type they are asked for.
    for (const brief of BRIEFS.filter((item) => item.brand === name)) assert.ok(familiesFor(brief.type).some((id) => fitting(id, stock, brief.text) === id), `${name}: ${brief.id}`);
    const files = [...kit.business.assets.map((asset) => asset.key), ...[kit.logo.primary, kit.logo.light].map((src) => assetKey(src ?? "") ?? "")];
    for (const key of files) assert.ok(await evalFile(key), `${key} is missing`);
  }
  assert.equal(await evalFile("eval/../../../package.json"), null);
  assert.equal(await evalFile("brand/someone/logo.webp"), null);
}

const ad = (briefId: string, slot: number, arm: Rated["arm"], rating: Rated["rating"], held = false): Rated => ({ briefId, slot, arm, held, rating, usdMade: 0.1, usdCheck: 0.02, msMade: 40_000 + slot * 10_000, msCheck: 20_000 });
// a/0 passed as it was, a/1 was repaired, b/0 was kept back.
const ads = [ad("a", 0, "both", "as_is"), ad("a", 1, "plain", "no"), ad("a", 1, "checked", "edits"), ad("b", 0, "plain", "no", true)];
const plain = resultOf(ads, "plain");
const checked = resultOf(ads, "checked");
assert.deepEqual([plain.shown, plain.held, plain.asIs, plain.edits, plain.no], [3, 0, 1, 0, 2]);
assert.deepEqual([checked.shown, checked.held, checked.asIs, checked.edits, checked.no], [2, 1, 1, 1, 0]);
// What was made for the ad kept back is paid for by the two that were shown.
assert.equal(Math.round(plain.usd * 1000), 100);
assert.equal(Math.round(checked.usd * 1000), 180);
assert.equal(plain.ms, 40_000);
assert.equal(checked.ms, 60_000);

assert.deepEqual(likely(28, 40), [55, 82]);
assert.deepEqual(likely(0, 0), [0, 100]);
const of = (yes: number, no: number) => resultOf([...Array(yes).fill("as_is"), ...Array(no).fill("no")].map((rating, index) => ad(`x${index}`, 0, "both", rating)), "checked");
assert.equal(apart(of(28, 12), of(30, 10)), false);
assert.equal(apart(of(34, 6), of(18, 22)), true);

const ids = Array.from({ length: 40 }, (_, index) => `ad-${index}`);
const order = [...ids].sort((a, b) => shuffleKey(a) - shuffleKey(b));
assert.notDeepEqual(order, ids);
assert.deepEqual(order, [...ids].reverse().sort((a, b) => shuffleKey(a) - shuffleKey(b)));

void kits().then(() => console.log("evaluation ok"));
