import assert from "node:assert/strict";
import { FIXTURE_AD, FIXTURE_SIZE, rawBlueprint } from "@/lib/blueprint/fixture";
import { codesOf, readBlueprint } from "@/lib/blueprint/shape";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import { defaultParams, FAMILIES, FAMILY_IDS, familyOf, isFamily, paramsOf } from "./families";

// Every type and layout of the library ends in a family, and every type has at least two to choose from or needs only one.
for (const type of Object.keys(ARCHETYPE_FULL).map(Number)) {
  for (const layout of [...codesOf("layout"), null]) assert.ok(isFamily(familyOf({ archetypeNo: type, layout })), `${type} ${layout}`);
  assert.ok(FAMILY_IDS.some((id) => FAMILIES[id].types.includes(type)), `type ${type} has a family`);
}
const reached = new Set(Object.keys(ARCHETYPE_FULL).map(Number).flatMap((type) => codesOf("layout").flatMap((layout) => [familyOf({ archetypeNo: type, layout }), familyOf({ archetypeNo: type, layout, visualTags: ["logo_wall"] })])));
assert.deepEqual(FAMILY_IDS.filter((id) => !reached.has(id)), [], "no family is out of reach");

assert.equal(familyOf({ archetypeNo: 3, layout: "full_bleed_photo" }), "stat");
// An outcome over a photo is the photo with its result on a card; the same photo under a problem is the photo alone.
assert.equal(familyOf({ archetypeNo: 1, layout: "full_bleed_photo" }), "photo_card");
assert.equal(familyOf({ archetypeNo: 7, layout: "full_bleed_photo" }), "photo_overlay");
assert.equal(familyOf({ archetypeNo: 1, layout: "split_text_visual" }), "split");
assert.equal(familyOf({ archetypeNo: 13, layout: "modular_grid", visualTags: ["logo_wall"] }), "logo_wall");

const blueprint = readBlueprint(rawBlueprint(), FIXTURE_SIZE, FIXTURE_AD).blueprint!;
const ad = { archetypeNo: 1, layout: "split_text_visual", blueprint };
const close = paramsOf("split", ad);
assert.equal(close.side, "end", "the picture is below the text");
assert.equal(close.share, 0.52);
assert.equal(close.ground, "page");
const loose = paramsOf("split", { ...ad, backgroundStyle: "dark_solid" }, "inspired");
assert.equal(loose.share, defaultParams("split").share, "inspired keeps the family, not the proportions");
assert.equal(paramsOf("headline", { archetypeNo: 11, layout: "centered_headline", backgroundStyle: "gradient_mesh" }).ground, "full");
assert.equal(paramsOf("headline", { archetypeNo: 11, layout: "centered_headline" }).align, "center");
console.log("families ok");
