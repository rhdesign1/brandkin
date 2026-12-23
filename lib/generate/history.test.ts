import assert from "node:assert/strict";
import { historySets, historyTitle, setForNotice, type HistoryRow } from "@/lib/generate/history";

const variant = (slot: number, archetype_no: number, output: Record<string, unknown> = {}) => ({ id: `v${slot}`, slot, headline: `H${slot}`, body: "", cta: "Book a demo", archetype_no, output });
const row: HistoryRow = {
  id: "g1",
  brief: "Turn our best customer quote into a LinkedIn ad",
  reference_ad_id: null,
  created_at: "2026-12-23T12:01:43Z",
  generation_variants: [variant(3, 4), variant(0, 1, { imageUrl: "https://example.com/a.png" }), variant(2, 3), variant(1, 4, { layout: "stack", formatId: "meta-4-5", quoteBy: "Jana, Acme" })],
};
const [set] = historySets([row, { ...row, id: "g2", generation_variants: [] }]);
assert.equal(historySets([row, { ...row, id: "g2", generation_variants: [] }]).length, 1);
assert.deepEqual(set.variants.map((item) => item.headline), ["H0", "H1", "H2", "H3"]);
// A kept layout, size and byline win; older rows get a planned layout.
assert.deepEqual(set.variants.map((item) => item.layout), ["photo", "stack", "stat", "type"]);
assert.equal(set.variants[1].format.id, "meta-4-5");
assert.equal(set.variants[1].quoteBy, "Jana, Acme");
assert.equal(set.variants[0].imageUrl, "https://example.com/a.png");
assert.equal(set.variants[0].generationId, "g1");

assert.equal(historyTitle("Write a new ad in the brand kit's voice. Copy the structure only. What the person asked for: make it about pricing.", true), "make it about pricing");
assert.equal(historyTitle("Write a new ad in the brand kit's voice. Copy the structure only.", true), "Based on an ad you picked");
assert.equal(historyTitle("Stats ad Change from the last round: bigger number", false), "Stats ad");

// Two runs a minute apart: each notice finds the run that finished before it.
const sets = [{ id: "a", at: 0, startedAt: 1_000_000 }, { id: "b", at: 0, startedAt: 1_060_000 }, { id: "local", at: 1_050_000 }];
assert.equal(setForNotice({ at: 1_050_000 }, sets)?.id, "a");
assert.equal(setForNotice({ at: 1_100_000 }, sets)?.id, "b");
assert.equal(setForNotice({ set: "local", at: 1_100_000 }, sets)?.id, "local");
assert.equal(setForNotice({ at: 9_000_000 }, sets), undefined);
console.log("history ok");
