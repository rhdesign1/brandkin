import assert from "node:assert/strict";
import { dailyLimit, quotaSnapshot, takeRun } from "./quota";

assert.equal(dailyLimit("trial"), 0);
assert.equal(dailyLimit("pro"), 8);
assert.equal(dailyLimit("admin"), 40);

const day = "2026-12-07";
assert.equal(takeRun("user-quota", "pro", day).ok, true);
assert.equal(quotaSnapshot("user-quota", "pro", day).used, 1);
for (let i = 0; i < 7; i += 1) assert.equal(takeRun("user-quota", "pro", day).ok, true);
assert.equal(takeRun("user-quota", "pro", day).ok, false);
assert.equal(takeRun("user-quota", "trial", day).ok, false);

console.log("quota ok");
