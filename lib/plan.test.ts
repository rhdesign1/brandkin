import assert from "node:assert/strict";
import { capabilities, parsePlan, type Plan } from "./plan";

assert.equal(parsePlan("pro"), "pro");
assert.equal(parsePlan("nope"), null);
assert.equal(capabilities("trial").filters, false);
assert.equal(capabilities("trial").similar, false);
assert.equal(capabilities("trial").inbox, false);
assert.equal(capabilities("pro").filters, true);
assert.equal(capabilities("pro").mcp, true);
assert.equal(capabilities("pro").inbox, false);
assert.equal(capabilities("admin").inbox, true);

console.log("plan ok");
