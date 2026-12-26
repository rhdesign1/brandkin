import assert from "node:assert/strict";
import { changeOf, hasSource, sourceId, sourceOf } from "./run-source";

assert.equal(hasSource({}), false);
assert.equal(hasSource({ archetypeNo: null, from: [], uploads: 0 }), false);
assert.equal(hasSource({ archetypeNo: 4 }), true);
assert.equal(hasSource({ from: ["a"] }), true);
assert.equal(hasSource({ uploads: 1 }), true);

assert.equal(sourceId({ id: "x1", href: "/radar?ad=x1" }), "radar-x1");
assert.equal(sourceId({ id: "radar-x1", href: "/radar?ad=x1" }), "radar-x1");
assert.equal(sourceId({ id: "lib1" }), "lib1");

const made = (headline: string, id: string | null, layout: "split" | "stack" = "split") => ({ headline, archetypeNo: 2, layout, basedOn: id ? { id, company: "Ramp", thumb: "" } : null });
const remix = [1, 2, 3, 4].map((n) => made(`H${n}`, "lib1"));

// A change starts from the ads the finished ones were built on, in the same layouts.
assert.deepEqual(sourceOf(remix), { archetypeNo: 2, from: ["lib1"], layouts: ["split", "split", "split", "split"] });
assert.deepEqual(changeOf(remix, { kind: "like", index: 2 }), { archetypeNo: 2, from: ["lib1"], layouts: ["split"], messages: ["H2"] });
assert.deepEqual(changeOf([made("A", "x"), made("B", "y", "stack")], { kind: "bolder" }), { archetypeNo: 2, from: ["x", "y"], layouts: ["split", "stack"], messages: ["A", "B"], direction: "bolder" });
assert.deepEqual(changeOf(remix, { kind: "stat" }), { archetypeNo: 3, direction: "stat" });
assert.equal(changeOf(remix, { kind: "like", index: 9 }), null);
// Ads from before references were kept fall back to their type.
assert.deepEqual(sourceOf([made("A", null)]), { archetypeNo: 2, layouts: ["split"] });
console.log("run-source ok");
