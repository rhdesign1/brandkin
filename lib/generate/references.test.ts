import assert from "node:assert/strict";
import { pickReferences, referenceBrief, scoreAd, toReference } from "./references";
import { AD_FORMATS } from "./types";
import type { Ad } from "../types";

function ad(id: string, company: string, extra: Partial<Ad>): Ad {
  return {
    id, company, platform: "Meta", format: "single image", archetypeNo: 1, secondaryArchetype: null,
    hook: "Close the books in 3 days", hookType: "outcome", layout: "headline top, product UI below",
    visualDescription: "Product screenshot on a calm background", visualElements: null, ocrText: null,
    industry: "fintech", offerType: null, funnelStage: null, ctaType: "learn_more", textDensity: "low",
    qualityScore: null, reviewStatus: "reviewed", storageKey: `${id}.png`,
    ...extra,
  } as Ad;
}

const format = AD_FORMATS[0];
const ads = [
  ad("a1", "Ramp", { archetypeNo: 4, offerType: "demo" }),
  ad("a2", "Ramp", { archetypeNo: 4, offerType: "demo" }),
  ad("a3", "Brex", { archetypeNo: 4, offerType: "free_trial" }),
  ad("a4", "Figma", { archetypeNo: 1, offerType: "demo" }),
  ad("a5", "Notion", { archetypeNo: 3, offerType: "none_brand" }),
  ad("a6", "Linear", { archetypeNo: 4, reviewStatus: "rejected" }),
  ad("a7", "Mews", { archetypeNo: 4, offerType: "demo", platform: "LinkedIn" }),
];

const request = { goal: "demo", archetypeNo: 4 };
const picked = pickReferences(ads, { brief: "finance close", kit: null, format, request, count: 4, seed: "s" });
assert.equal(picked.length, 4);
assert.ok(picked.every((item) => item.archetypeNo === 4), "with a type chosen every pick is of that type");
assert.deepEqual(new Set(picked.slice(0, 3).map((item) => item.company)).size, 3, "a brand comes back only once the others are used up");
assert.ok(!picked.some((item) => item.id === "a6"), "rejected ads are skipped");
assert.ok(scoreAd(ads[0], { brief: "", kit: null, format, request }) > scoreAd(ads[3], { brief: "", kit: null, format, request }));

// Too few ads of a type: others fill in, one per brand.
const rare = pickReferences(ads, { brief: "", kit: null, format, request: { goal: null, archetypeNo: 3 }, count: 3, seed: "s" });
assert.equal(rare.length, 3);
assert.equal(rare[0].company, "Notion");

const open = pickReferences(ads, { brief: "", kit: null, format, request: { goal: null, archetypeNo: null }, count: 3, seed: "s" });
assert.equal(new Set(open.map((item) => item.archetypeNo)).size, 3, "an open type spreads across archetypes");

const brief = referenceBrief(picked[0]);
assert.ok(!brief.includes(picked[0].company), "the reference brand stays out of the prompt");
assert.ok(!brief.includes("Close the books"), "the reference wording stays out of the prompt");

// The description reaches the prompt only without the brand, its words, its numbers and the reviewer's list of elements.
const loud = toReference(ad("b1", "Ramp", {
  visualDescription: "Dark Ramp card on a green gradient. Badge says close the books in 3 days. Large product screenshot on the right.",
  visualElements: "Ramp logo, green Visa card, 5% badge",
}));
assert.equal(loud.visualDescription, "Dark the brand card on a green gradient. Large product screenshot on the right.");
const told = referenceBrief(loud);
for (const leak of ["Ramp", "Visa", "5%", "books", "3 days"]) assert.ok(!told.includes(leak), `${leak} stays out`);

console.log("references ok");
