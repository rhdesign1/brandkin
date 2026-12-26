import assert from "node:assert/strict";
import { tasteReady, tasteScore } from "./taste";

assert.equal(tasteReady(3, 10), false);
assert.equal(tasteReady(4, 3), false);
assert.equal(tasteReady(4, 4), true);
assert.equal(tasteReady(33, 42), true);

assert.equal(tasteScore(null, 0.8), null);
assert.equal(tasteScore(0.91, 0.42), 0.49);
assert.equal(tasteScore(0.2, 0.85), -0.65);
assert.equal(tasteScore(1, -1), 1);

console.log("taste ok");
