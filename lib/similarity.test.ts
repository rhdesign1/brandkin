import assert from "node:assert/strict";
import { SIMILARITY_MIN, isSimilar } from "./similarity";

assert.equal(SIMILARITY_MIN, 0.84);
assert.equal(isSimilar(0.84), true);
assert.equal(isSimilar(0.839), false);

console.log("similarity ok");
