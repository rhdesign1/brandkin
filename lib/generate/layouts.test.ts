import assert from "node:assert/strict";
import { facetOf } from "../taxonomy";
import { angleOf, isAdLayout, LAYOUT_OF_CODE, layoutFor, layoutHasImage, planLayouts, setRule } from "./layouts";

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

// Every layout code of the library is mapped on purpose, and no code maps that the library does not have.
const codes = (facetOf("layout")?.values ?? []).map((value) => value.code);
assert.ok(codes.length >= 18);
assert.deepEqual(codes.filter((code) => !isAdLayout(LAYOUT_OF_CODE[code])), []);
assert.deepEqual(Object.keys(LAYOUT_OF_CODE).filter((code) => !codes.includes(code)), []);
assert.equal(layoutFor(1, "comparison_columns"), "split");
assert.equal(layoutFor(1, "poster_type"), "type");
assert.equal(layoutFor(11, "full_bleed_photo"), "photo");
assert.equal(layoutFor(9, "left_text_block"), "stack");
// A number and a real quote win over the frame they came in; without them the frame stays.
assert.equal(layoutFor(3, "split_text_visual", { number: true }), "stat");
assert.equal(layoutFor(3, "split_text_visual"), "split");
assert.equal(layoutFor(4, "centered_headline", { quote: true }), "quote");
assert.equal(layoutFor(4, "centered_headline"), "type");

// Four ads on one layout each get their own angle; a mixed set differs by layout already.
const rules = [0, 1, 2, 3].map((index) => setRule(["split", "split", "split", "split"], index));
assert.equal(new Set(rules).size, 4);
assert.ok(rules.every((rule) => rule.includes("same layout")));
assert.equal(angleOf(["photo", "split"], 0), null);
assert.equal(setRule(["split"], 0), "");

// Type-only layouts cost no image.
assert.equal(layoutHasImage("stat"), false);
assert.equal(layoutHasImage("photo"), true);

console.log("layouts ok");
