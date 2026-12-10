import assert from "node:assert/strict";
import { pickReferences, referenceBrief, scoreAd } from "./references";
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
assert.equal(new Set(picked.map((item) => item.company)).size, 4, "one ad per brand");
assert.ok(!picked.some((item) => item.id === "a6"), "rejected ads are skipped");
assert.equal(picked[0].archetypeNo, 4, "the requested type ranks first");
assert.ok(scoreAd(ads[0], { brief: "", kit: null, format, request }) > scoreAd(ads[3], { brief: "", kit: null, format, request }));

const open = pickReferences(ads, { brief: "", kit: null, format, request: { goal: null, archetypeNo: null }, count: 3, seed: "s" });
assert.equal(new Set(open.map((item) => item.archetypeNo)).size, 3, "an open type spreads across archetypes");

const brief = referenceBrief(picked[0]);
assert.ok(!brief.includes(picked[0].company), "the reference brand stays out of the prompt");
assert.ok(!brief.includes("Close the books"), "the reference wording stays out of the prompt");
console.log("references ok");
