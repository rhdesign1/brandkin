import assert from "node:assert/strict";
import { campaignAds, campaignLayouts, finishedAds, headlinesOf } from "@/lib/generate/campaign";
import { AD_FORMATS, type GeneratedVariant } from "@/lib/generate/types";
import { designOf } from "@/lib/render/design";
import { defaultParams } from "@/lib/render/families";

const ad = {
  id: "ad-1", generationId: "g", logId: "l", hook: "", archetypeNo: 7, archetype: "", headline: "Stop switching inboxes", body: "Every channel in one list.", cta: "Book a demo",
  lines: ["One list for every channel", "Stop switching inboxes", " "], format: AD_FORMATS[0], colors: { bg: "#fff", fg: "#000", accent: "#00f" }, imagePrompt: "", imageUrl: null, providers: { copy: "gemini", image: "mock" },
  design: { family: "headline", params: defaultParams("headline"), extras: {}, media: {} },
} as unknown as GeneratedVariant;

assert.deepEqual(headlinesOf(ad), ["Stop switching inboxes", "One list for every channel"]);
const layouts = campaignLayouts(ad);
assert.equal(layouts[0], "headline");
assert.ok(layouts.includes("poster") && !layouts.includes("split") && !layouts.includes("stat"), layouts.join());

const ads = campaignAds(ad, { headlines: headlinesOf(ad), layouts: ["headline", "poster"] });
assert.deepEqual(ads.map((item) => [item.layout, item.variant.headline, item.own]), [
  ["headline", "Stop switching inboxes", true], ["poster", "Stop switching inboxes", false],
  ["headline", "One list for every channel", false], ["poster", "One list for every channel", false],
]);
assert.equal(designOf(ads[3].variant).family, "poster");
// The headline that was swapped out stays among the others.
assert.ok(ads[2].variant.lines?.includes("Stop switching inboxes"));

const [square, portrait] = AD_FORMATS;
const done = finishedAds(ads.map((item, index) => ({ ad: item, formats: index === 1 ? [] : index === 2 ? [portrait] : [square, portrait] })), "x");
assert.deepEqual(done.map((item) => [item.id, item.format.id, item.formats?.length]), [["campaign-x-3", portrait.id, undefined], ["campaign-x-4", square.id, 2]]);
assert.ok(done.every((item) => item.logId === undefined && item.generationId === "g"));

// A customer's quote keeps its words.
assert.deepEqual(headlinesOf({ ...ad, design: { ...ad.design!, family: "quote" } }), ["Stop switching inboxes"]);
console.log("campaign ok");
