import assert from "node:assert/strict";
import { historySets, historyTitle, type HistoryRow } from "@/lib/generate/history";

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
assert.deepEqual(set.variants.map((item) => item.layout), ["photo_overlay", "stack", "stat", "poster"]);
assert.equal(set.variants[1].format.id, "meta-4-5");
assert.equal(set.variants[1].quoteBy, "Jana, Acme");
assert.equal(set.variants[0].imageUrl, "https://example.com/a.png");
assert.equal(set.variants[0].generationId, "g1");

assert.equal(historyTitle("Write a new ad in the brand kit's voice. Copy the structure only. What the person asked for: make it about pricing.", true), "make it about pricing");
assert.equal(historyTitle("Write a new ad in the brand kit's voice. Copy the structure only.", true), "Based on an ad you picked");
assert.equal(historyTitle("Stats ad Change from the last round: bigger number", false), "Stats ad");

// Ads the check held back stay out of Recents; where none passed, the best one was shown.
const checked = (slot: number, passed: boolean, score: number | null) => variant(slot, 1, { check: { passed, score }, lines: ["Another line"] });
assert.deepEqual(historySets([{ ...row, generation_variants: [checked(0, true, 4.2), checked(1, false, 3), variant(2, 1)] }])[0].variants.map((item) => item.headline), ["H0", "H2"]);
assert.deepEqual(historySets([{ ...row, generation_variants: [checked(0, false, 3.1), checked(1, false, 3.6)] }])[0].variants.map((item) => [item.headline, item.lines?.[0]]), [["H1", "Another line"]]);

console.log("history ok");
