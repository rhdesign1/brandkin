import assert from "node:assert/strict";
import { layoutFor, layoutHasImage, planLayouts } from "./layouts";

// Four variants that all asked for the same layout still come back in four different ones, the first as asked.
const four = planLayouts(["quote", "quote", "quote", "quote"]);
assert.equal(four[0], "quote");
assert.equal(new Set(four).size, 4);

// Different asks are kept as they are.
assert.deepEqual(planLayouts(["photo", "stat", "split", "type"]), ["photo", "stat", "split", "type"]);

// The reference's own layout words win over its archetype.
assert.equal(layoutFor(4, "Full-bleed photo with the headline overlaid on the bottom"), "photo");
assert.equal(layoutFor(1, "Split: copy left, product right"), "split");
assert.equal(layoutFor(3, null), "stat");
assert.equal(layoutFor(null, null), "photo");

// Type-only layouts cost no image.
assert.equal(layoutHasImage("stat"), false);
assert.equal(layoutHasImage("photo"), true);

console.log("layouts ok");
