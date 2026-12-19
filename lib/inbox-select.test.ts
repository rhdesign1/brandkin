import assert from "node:assert/strict";
import { idsBetween, selectBrandCard, toggleId, triageSplit, unionIds } from "./inbox-select";

const ids = ["a", "b", "c", "d", "e"];

assert.deepEqual(toggleId([], "a"), ["a"]);
assert.deepEqual(toggleId(["a", "b"], "a"), ["b"]);
assert.deepEqual(toggleId(["a"], "b"), ["a", "b"]);

assert.deepEqual(idsBetween(ids, 1, 3), ["b", "c", "d"]);
assert.deepEqual(idsBetween(ids, 3, 1), ["b", "c", "d"]);
assert.deepEqual(idsBetween(ids, 0, 0), ["a"]);
assert.deepEqual(idsBetween([], 0, 2), []);
assert.deepEqual(idsBetween(ids, -4, 1), ["a", "b"]);
assert.deepEqual(idsBetween(ids, 3, 99), ["d", "e"]);

assert.deepEqual(unionIds(["a"], ["a", "b"]), ["a", "b"]);

assert.deepEqual(triageSplit(["a", "b", "c", "d"], ["b", "d"]), {
  approve: ["b", "d"],
  reject: ["a", "c"],
});
assert.deepEqual(triageSplit(["a", "b"], []), { approve: [], reject: ["a", "b"] });
assert.deepEqual(triageSplit(["a"], ["a", "missing"]), { approve: ["a"], reject: [] });
assert.deepEqual(triageSplit(["a", "b", "c"], ["a"], ["b"]), { approve: ["a"], reject: ["c"] });
assert.deepEqual(triageSplit(["a", "b"], ["b"], ["a"]), { approve: ["b"], reject: [] });

const mews = ["m1", "m2", "m3"];
assert.deepEqual(selectBrandCard([], "m2", mews, false), mews);
assert.deepEqual(selectBrandCard(["m1", "m2", "m3", "n1"], "m2", mews, false), ["m1", "m3", "n1"]);
assert.deepEqual(selectBrandCard(["m1", "n1"], "m2", mews, false), ["m1", "n1", "m2"]);
assert.deepEqual(selectBrandCard([], "m2", mews, true), ["m2"]);
assert.deepEqual(selectBrandCard(["m1", "m2"], "m1", mews, true), ["m2"]);

console.log("inbox-select ok");
