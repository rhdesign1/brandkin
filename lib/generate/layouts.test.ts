import assert from "node:assert/strict";
import { familyOf } from "../render/families";
import { angleOf, layoutHasImage, layoutsThen, setRule } from "./layouts";
import type { FamilyId } from "../render/families";

// Runs logged before layouts were kept come back in four different ones.
assert.deepEqual(layoutsThen([1, 4, 3, 4]), ["photo_overlay", "quote", "stat", "poster"]);
assert.equal(new Set(layoutsThen([4, 4, 4, 4])).size, 4);
assert.equal(layoutsThen([null])[0], "photo_overlay");

// The frame the reference came in decides where its type does not.
assert.equal(familyOf({ archetypeNo: 1, layout: "split_text_visual" }), "split");
assert.equal(familyOf({ archetypeNo: 7, layout: "full_bleed_photo" }), "photo_overlay");
assert.equal(familyOf({ archetypeNo: 1, layout: "left_text_block" }), "stack");

// Four ads on one layout each get their own angle; a mixed set differs by layout already.
const four: FamilyId[] = ["split", "split", "split", "split"];
const rules = four.map((_, index) => setRule(four, index));
assert.equal(new Set(rules).size, 4);
assert.equal(angleOf(["photo_overlay", "split"], 0), null);
assert.equal(setRule(["split"], 0), "");
assert.ok(rules.every((rule) => rule.length > 0));

// Layouts of type, colour and the brand's own files cost no image.
assert.equal(layoutHasImage("stat"), false);
assert.equal(layoutHasImage("ui_crop"), false);
assert.equal(layoutHasImage("photo_overlay"), true);

console.log("layouts ok");
