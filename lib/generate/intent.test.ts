import assert from "node:assert/strict";
import { classifyPalette, needsQuestion, readFollowUp } from "./intent";

assert.equal(needsQuestion("A calm hotel ad"), true);
assert.equal(needsQuestion("A calm ad for hotel operators who want fewer front-desk calls"), false);
assert.deepEqual(readFollowUp("more like #2"), { kind: "like", index: 2 });
assert.equal(readFollowUp("try a stat hook").kind, "stat");
assert.equal(readFollowUp("make it bolder").kind, "bolder");
assert.equal(readFollowUp("shorter headline").kind, "refine");

const palette = classifyPalette([
  { hex: "#ffffff", count: 40 },
  { hex: "#111111", count: 30 },
  { hex: "#5e6ad2", count: 12 },
  { hex: "#f2f3f5", count: 8 },
]);
assert.ok(palette.some((item) => item.role === "background" && item.hex === "#ffffff"));
assert.ok(palette.some((item) => item.role === "text"));
assert.ok(palette.some((item) => item.role === "accent" && item.hex === "#5e6ad2"));

console.log("intent ok");
