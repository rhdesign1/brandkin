import assert from "node:assert/strict";
import { FIXTURE_AD, FIXTURE_SIZE, rawBlueprint } from "@/lib/blueprint/fixture";
import { readBlueprint } from "@/lib/blueprint/shape";
import type { Ad } from "../types";
import { toReference } from "./references";
import type { BrandProof } from "../proof/proofs";
import { adPrompt, planAds, streamBuild, type RunPlan } from "./run";
import { formatById, type GeneratedVariant } from "./types";

for (const key of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "HIGGSFIELD_API_KEY", "HF_KEY"]) delete process.env[key];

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
void main();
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
