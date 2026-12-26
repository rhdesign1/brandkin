import assert from "node:assert/strict";
import { aspectOf, BLUEPRINT_RULES, BLUEPRINT_SCHEMA, conceptText, disagreements, layoutText, overlap, readBlueprint, type Blueprint } from "./shape";
import { FIXTURE_AD as ad, FIXTURE_SIZE as size, rawBlueprint } from "./fixture";

const read = (change: Record<string, unknown> = {}) => readBlueprint(rawBlueprint(change), size, ad);
const good = read().blueprint!;
assert.ok(good, "a sound answer is read");
assert.deepEqual(good.zones[1].box, { x: 0.06, y: 0.128, w: 0.84, h: 0.208 }, "pixels become fractions");
assert.equal(good.zones[1].type?.sizeRatio, 0.056, "type is measured against the height");
assert.deepEqual(good.hierarchy, ["z2", "z4", "z3", "z1"], "ids are ours, in the model's order");
assert.equal(good.canvas.aspect, "4:5");
assert.equal(aspectOf(1200, 628), "1.91:1");
assert.equal(aspectOf(1080, 1080), "1:1");

// What a schema cannot hold is caught here.
const zone = (box: Record<string, number>) => [{ ...(rawBlueprint().zones as Record<string, unknown>[])[1], ...box }];
assert.match(read({ zones: zone({ right: 1400 }) }).problem!, /outside/);
assert.match(read({ zones: zone({ right: 10 }) }).problem!, /outside/, "a box with no width");
assert.equal(read({ zones: zone({ right: 1020 }) }).blueprint?.zones[0].box.w, 0.94, "a hair over the edge is rounding");
assert.match(read({ zones: [] }).problem!, /zones/);
assert.match(read({ layoutCode: "made_up" }).problem!, /layout/);
assert.match(read({ archetypeNo: 40 }).problem!, /type/);
assert.match(read({ craftScore: "high" }).problem!, /scores/);

// Nothing of the ad itself gets through.
const copy = rawBlueprint().copy as Record<string, unknown>;
// A headline shape that holds the ad's number, its advertiser or a run of its words is left out. The reading stays: its zones name nobody.
for (const formula of ["Close [THING] in 3 days", "Ramp for [AUDIENCE]", "Close the books in [TIME]"]) {
  const kept = read({ copy: { ...copy, formula } });
  assert.deepEqual([kept.problem, kept.blueprint?.copy.formula, (kept.blueprint?.zones.length ?? 0) > 0], [null, "", true]);
}
assert.equal(read({ copy: { ...copy, formula: "[OUTCOME] without [PAIN]" } }).blueprint?.copy.formula, "[OUTCOME] without [PAIN]");
const visual = rawBlueprint().visual as Record<string, unknown>;
assert.equal(read({ visual: { ...visual, brief: "Ramp card on a table, 3 receipts, soft light from the left" } }).blueprint?.visual.brief, "the brand card on a table, soft light from the left");
assert.equal(read({ copy: { ...copy, slots: [{ name: "Ramp users", kind: "audience", words: 2 }] } }).blueprint?.copy.slots.length, 0);
assert.deepEqual(read({ requires: ["quote", "a unicorn"] }).blueprint?.requires, ["quote"]);
assert.equal(read({ whitespaceRatio: 9 }).blueprint?.whitespaceRatio, 1);

// The schema asks for every key of every object, as the API wants it.
(function walk(node: any) {
  if (Array.isArray(node)) return node.forEach(walk);
  if (!node || typeof node !== "object") return;
  if (node.type === "object") {
    assert.equal(node.additionalProperties, false);
    assert.deepEqual(node.required, Object.keys(node.properties));
  }
  for (const key of ["minimum", "maximum", "minLength", "maxLength", "nullable"]) assert.ok(!(key in node), `${key} is not supported`);
  Object.values(node).forEach(walk);
})(BLUEPRINT_SCHEMA);
assert.ok(!/undefined/.test(BLUEPRINT_RULES));

assert.equal(layoutText(good), layoutText(read().blueprint!));
assert.ok(!/Ramp|\bbooks\b/.test(layoutText(good) + conceptText(good, { industry: "finance_spend", personas: ["finance_cfo"], goal: "demo" })));
assert.match(conceptText(good, { industry: "finance_spend" }), /finance spend/);

assert.deepEqual(disagreements(good, good), []);
const other: Blueprint = { ...good, archetypeNo: 7, craftScore: 4, requires: [], zones: good.zones.map((item) => (item.role === "headline" ? { ...item, box: { x: 0.5, y: 0.7, w: 0.4, h: 0.2 } } : item)) };
assert.equal(disagreements(good, other).length, 4);
assert.equal(overlap({ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 0.5 }), 0.5);
console.log("blueprint shape ok");
