import assert from "node:assert/strict";
import { mergeSaved } from "./saved";

assert.deepEqual(mergeSaved(["b", "a"], ["a", "c"]), ["b", "a", "c"]);
assert.deepEqual(mergeSaved(["a"], ["", "a", "a"]), ["a"]);
assert.deepEqual(mergeSaved([], ["new"]), ["new"]);

console.log("saved merge ok");
