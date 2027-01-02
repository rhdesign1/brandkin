import assert from "node:assert/strict";
import { FIXTURE_AD, FIXTURE_SIZE, rawBlueprint } from "@/lib/blueprint/fixture";
import { readBlueprint } from "@/lib/blueprint/shape";
import type { Ad } from "../types";
import { toReference } from "./references";
import type { BrandProof } from "../proof/proofs";
import { adPrompt, planAds, streamBuild, type RunPlan } from "./run";
import { stockOf } from "./readiness";
import { filled, visualKeys, wholeWindow } from "./visuals";
import { coerceBrandKit, formatById, type BrandAsset, type GeneratedVariant } from "./types";

for (const key of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "HIGGSFIELD_API_KEY", "HF_KEY"]) delete process.env[key];
// The layouts below are about which ad is followed how; a picture made by a model stands in for the brand's own until the end.
process.env.MADE_PICTURES = "on";

const ad = (id: string, company: string, extra: Partial<Ad>) => ({
  id, company, format: "single_image", archetypeNo: 1, hook: `${company} closes your books in 3 days`, hookType: "outcome", layout: "split_text_visual",
  visualDescription: `${company} product window on a calm background`, visualElements: `${company} logo, Visa card`, ocrText: `${company} closes your books in 3 days`, storageKey: `${id}.png`, ...extra,
}) as Ad;
const plan = (more: Partial<RunPlan>): RunPlan => ({ brief: "Ads for finance teams", kit: null, formats: [formatById("meta-1-1")], references: [], ...more });

// A remix keeps one layout, the reference's.
for (const [layout, expected] of [["split_text_visual", "split"], ["full_bleed_photo", "photo_card"], ["poster_type", "poster"], ["left_text_block", "stack"], ["device_frame", "split"]] as const) {
  const plans = planAds(plan({ references: [toReference(ad("r", "Ramp", { layout }))] }));
  assert.deepEqual(plans.map((item) => item.layout), [expected, expected, expected, expected], layout);
}
// Several references: each ad follows its own.
const three = [ad("a", "Ramp", {}), ad("b", "Brex", { layout: "full_bleed_photo" }), ad("c", "Mews", { layout: "poster_type" })].map((item) => toReference(item));
assert.deepEqual(planAds(plan({ references: three })).map((item) => item.layout), ["split", "photo_card", "poster", "split"]);
// A follow-up keeps the layouts of the ads it changes.
assert.deepEqual(planAds(plan({ references: three, layouts: ["stack"] })).map((item) => item.layout), ["stack", "stack", "stack", "stack"]);
// A number ad needs a number in the reference, a quote ad a customer's words in the brand.
const number: BrandProof = { id: "p1", kind: "number", text: "196% higher response rates", value: "196%", person: "", role: "", company: "", sourceUrl: "", sourceNote: "Cue customer survey", verified: true };
const statRef = toReference(ad("s", "Ramp", { archetypeNo: 3 }));
assert.equal(planAds(plan({ references: [statRef], proofs: [number] }))[0].layout, "stat");
assert.equal(planAds(plan({ references: [statRef], proofs: [] }))[0].layout, "headline");
// One nobody confirmed is not a number the brand has.
assert.equal(planAds(plan({ references: [statRef], proofs: [{ ...number, verified: false }] }))[0].layout, "headline");
// A type without an ad to follow goes through the layouts made for it.
assert.deepEqual(planAds(plan({ archetypeNo: 9 })).map((item) => item.layout), ["checklist", "grid", "stack", "checklist"]);

// No prompt holds the reference's company, words, numbers or its list of elements.
for (const references of [three.slice(0, 1), three]) {
  const input = plan({ references, messages: ["Close faster"], direction: "bolder" });
  planAds(input).forEach((item, index) => {
    const prompt = adPrompt(input, item, index, 4);
    for (const leak of ["Ramp", "Brex", "Mews", "Visa", "3 days", "closes your books"]) assert.ok(!prompt.includes(leak), `${leak} in the prompt`);
    assert.ok(prompt.includes("Close faster") && prompt.includes("bolder"));
  });
}

async function main() {
  // "All sizes" is one ad in every size, not a different ad per size.
  const formats = ["meta-1-1", "meta-4-5", "meta-9-16", "li-1-2-1"].map(formatById);
  const made: GeneratedVariant[] = [];
  for await (const event of streamBuild({ ...plan({ references: three.slice(0, 1), formats }), runId: "t" })) if (event.variant) made.push(event.variant);
  assert.equal(made.length, 4);
  assert.ok(made.every((variant) => variant.format.id === "meta-1-1" && variant.formats?.length === 4));
  assert.ok(made.every((variant) => variant.layout === "split" && variant.basedOn?.id === "a"));
  assert.ok(made.every((variant) => !("score" in variant) && !("critique" in variant)));
  assert.ok(made.every((variant) => variant.providers.copy === "mock"));
  // A number ad carries the figure and its source from the proof, not from a model.
  const stats: GeneratedVariant[] = [];
  for await (const event of streamBuild({ ...plan({ references: [statRef], proofs: [number] }), runId: "s" })) if (event.variant) stats.push(event.variant);
  assert.deepEqual(stats[0].design?.extras.stat, { figure: "196%", label: "higher response rates", source: "Cue customer survey" });
  assert.deepEqual(stats[0].design?.proofs, ["p1"]);
  console.log("run ok");
}

{
  // An ad found for a type keeps that type's layout when its own was made for another type; one the person picked is followed as it is.
  const photo = toReference(ad("x", "Ramp", { archetypeNo: 6, layout: "full_bleed_photo" }));
  const other = { ...photo, family: "photo_card" as const };
  assert.equal(planAds(plan({ references: [other], archetypeNo: 6, found: true }))[0].layout, "comparison");
  assert.equal(planAds(plan({ references: [other], archetypeNo: 6 }))[0].layout, "photo_card");
}
{
  // An ad that follows a read ad takes that ad's places with it, as long as it stays close to it and its layout can stand in them.
  const built = readBlueprint(rawBlueprint(), FIXTURE_SIZE, FIXTURE_AD).blueprint;
  const readAd = toReference(ad("z", "Ramp", { archetypeNo: 7, layout: "left_text_block" }), built);
  const [close] = planAds(plan({ references: [readAd] }));
  assert.deepEqual([close.layout, close.places?.zones.map((zone) => zone.role).join(" ")], ["split", "logo headline body photo"]);
  assert.equal(planAds(plan({ references: [readAd], tightness: "looser" }))[0].places, null);
  assert.equal(planAds(plan({ references: [toReference(ad("y", "Ramp", { archetypeNo: 7, layout: "left_text_block" }))] }))[0].places, null);
}

// From here on no picture is made by a model, as the app runs: an ad shows the brand's own pictures or none.
async function own() {
  delete process.env.MADE_PICTURES;
  const asset = (more: Partial<BrandAsset>): BrandAsset => ({ key: "brand/u/photo-1.webp", kind: "photo", name: "Ring", mime: "image/webp", size: 1, addedAt: "2026-12-25T00:00:00.000Z", label: "Silver ring on white sand", width: 1600, height: 1000, ...more });
  const kit = (assets: BrandAsset[]) => coerceBrandKit({ name: "Stream", website: "https://sandbar.com", business: { assets } })!;
  const layoutsOf = (assets: BrandAsset[]) => planAds(plan({ references: three, kit: kit(assets) })).map((item) => item.layout);

  // A brand with no picture of its own gets type alone where the followed ad has a photo.
  assert.deepEqual(layoutsOf([]), ["headline", "headline", "poster", "headline"]);
  // Its own photo stands where the followed ad has one, in the layouts it is sharp enough for.
  assert.deepEqual(layoutsOf([asset({})]), ["split", "photo_card", "poster", "split"]);
  assert.deepEqual(layoutsOf([asset({ width: 1220, height: 640 })]), ["split", "split", "poster", "split"]);
  // With product screens and no photo, the screen stands there in its frame.
  const screen = asset({ key: "brand/u/screenshot-1.webp", kind: "screenshot", label: "Email editor", feature: "Email editor", focus: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 } });
  assert.deepEqual(layoutsOf([screen]), ["ui_crop", "ui_crop", "poster", "ui_crop"]);
  // A picture read off the site waits for the person's yes, and one with words set into it never stands beside a headline.
  assert.deepEqual(layoutsOf([asset({ source: "website", verified: false })]), ["headline", "headline", "poster", "headline"]);
  assert.deepEqual(layoutsOf([asset({ bakedText: true })]), ["headline", "headline", "poster", "headline"]);

  // A photo whose subject fills it (a phone held up, its screen full of words) leaves no calm place for a line over it: it stands beside the words.
  assert.equal(filled({ focus: { x: 0.1, y: 0.05, w: 0.8, h: 0.9 } }), true);
  assert.equal(filled({ focus: { x: 0.2, y: 0.4, w: 0.4, h: 0.4 } }), false);
  assert.equal(filled({ focus: { x: 0.1, y: 0.1, w: 0.7, h: 0.73 } }), false);
  assert.equal(filled({ focus: null }), false);
  assert.deepEqual(layoutsOf([asset({ focus: { x: 0.1, y: 0.05, w: 0.8, h: 0.9 } })]), ["split", "split", "poster", "split"]);

  // Ads that would be type alone take the brand's own screen or picture, until half of the set shows one.
  const typed = (assets: BrandAsset[], more: Partial<RunPlan> = {}) => planAds(plan({ archetypeNo: 11, kit: kit(assets), ...more })).map((item) => item.layout);
  assert.deepEqual(typed([]), ["headline", "poster", "headline", "poster"]);
  assert.deepEqual(typed([screen]), ["ui_crop", "ui_crop", "headline", "poster"]);
  assert.deepEqual(typed([screen, asset({})]), ["ui_crop", "split", "headline", "poster"]);
  assert.deepEqual(typed([asset({})]), ["split", "split", "headline", "poster"]);
  // A layout the person chose stays, and so does a set that already shows enough.
  assert.deepEqual(typed([screen], { layouts: ["headline"] }), ["headline", "headline", "headline", "headline"]);
  assert.deepEqual(layoutsOf([screen]), ["ui_crop", "ui_crop", "poster", "ui_crop"]);

  // A whole app window is too dense to show whole: compact screens come first, and the plan is told which is which.
  assert.deepEqual([wholeWindow({ width: 1600, height: 1000 }), wholeWindow({ width: 900, height: 700 }), wholeWindow({ width: 1500, height: 2800 })], [true, false, false]);
  const part = asset({ key: "brand/u/screenshot-2.webp", kind: "screenshot", label: "Schedule send", width: 880, height: 620 });
  const stock = stockOf(kit([screen, part]), []);
  assert.deepEqual(stock.screens.map((item) => item.label), ["Schedule send", "Email editor"]);
  assert.deepEqual(visualKeys(stock).map((item) => [item.key, item.label, item.whole ?? false]), [["S1", "Schedule send", false], ["S2", "Email editor", true]]);

  const made: GeneratedVariant[] = [];
  for await (const event of streamBuild({ ...plan({ references: three.slice(0, 2), kit: kit([asset({ focus: { x: 0.2, y: 0.4, w: 0.4, h: 0.4 } })]), count: 2 }), runId: "own" })) if (event.variant) made.push(event.variant);
  // The ad shows the brand's own file as it is, with the part that matters kept in view, and says so.
  assert.deepEqual(made.map((variant) => [variant.layout, variant.imageUrl, variant.providers.image, variant.imagePrompt, variant.design?.media.focal]), [
    ["split", "/api/brand/assets/brand/u/photo-1.webp", "brand", "", { x: 0.4, y: 0.6 }],
    ["photo_card", "/api/brand/assets/brand/u/photo-1.webp", "brand", "", { x: 0.4, y: 0.6 }],
  ]);
  const screens: GeneratedVariant[] = [];
  for await (const event of streamBuild({ ...plan({ references: three.slice(0, 1), kit: kit([screen]), count: 1 }), runId: "scr" })) if (event.variant) screens.push(event.variant);
  assert.deepEqual([screens[0].layout, screens[0].imageUrl, screens[0].design?.media.screen?.src], ["ui_crop", null, "/api/brand/assets/brand/u/screenshot-1.webp"]);
  // With nothing of its own the ad is type alone: no picture is made up.
  const bare: GeneratedVariant[] = [];
  for await (const event of streamBuild({ ...plan({ references: three.slice(0, 1), kit: kit([]), count: 1 }), runId: "bare" })) if (event.variant) bare.push(event.variant);
  assert.deepEqual([bare[0].layout, bare[0].imageUrl], ["headline", null]);
}

void main().then(own);
