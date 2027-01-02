import assert from "node:assert/strict";

function decision(status: string | null, hasKit: boolean): "show" | "library" {
  if (status === "skipped" || status === "finished" || hasKit) return "library";
  return "show";
}

assert.equal(decision(null, false), "show");
assert.equal(decision("skipped", false), "library");
assert.equal(decision("finished", false), "library");
assert.equal(decision(null, true), "library");
assert.equal(decision("skipped", true), "library");

console.log("onboarding status ok");
