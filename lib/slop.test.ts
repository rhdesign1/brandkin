import assert from "node:assert/strict";
import { SLOP_THRESHOLD, isSlop, scoutSlopDecision } from "./slop";

assert.equal(SLOP_THRESHOLD, 0.62);
assert.equal(isSlop(0.62), true);
assert.equal(isSlop(0.61), false);
assert.equal(isSlop(null), false);
assert.deepEqual(scoutSlopDecision(0.8), { flagged: true, collect: false });
assert.deepEqual(scoutSlopDecision(0.2), { flagged: false, collect: true });
assert.deepEqual(scoutSlopDecision(null), { flagged: false, collect: true });

console.log("slop ok");
