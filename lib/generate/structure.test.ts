import assert from "node:assert/strict";
import { readTightness, structureBrief } from "./structure";

const brief = structureBrief({
  adId: "ad-northwind",
  archetypeNo: 4,
  layout: "split",
  hookType: "stat",
  visualElements: "product on the right",
  visualDescription: "soft gradient behind a device",
  tightness: "match",
});

assert.match(brief, /Copy the structure only/);
assert.match(brief, /Archetype number: 4/);
assert.match(brief, /Hook type: stat/);
assert.equal(brief.includes("ad-northwind"), false);
assert.equal(brief.includes("Northwind"), false);
assert.equal(brief.includes("The hotel system that stays out of the way"), false);
assert.match(structureBrief({ ...blank(), tightness: "closer" }), /Stay close to this layout/);
assert.match(structureBrief({ ...blank(), tightness: "looser" }), /vary the composition/);
assert.equal(readTightness("closer to the reference"), "closer");
assert.equal(readTightness("make this one looser"), "looser");
assert.equal(readTightness("make it bolder"), null);

function blank() {
  return {
    adId: "ad-1",
    archetypeNo: 1,
    layout: "centered",
    hookType: "direct",
    visualElements: null,
    visualDescription: null,
    tightness: "match" as const,
  };
}

console.log("structure ok");
