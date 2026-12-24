import assert from "node:assert/strict";
import type { Ad } from "../types";
import { toReference } from "./references";
import { adPrompt, planAds, streamBuild, type RunPlan } from "./run";
import { formatById, type GeneratedVariant } from "./types";

for (const key of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "HIGGSFIELD_API_KEY", "HF_KEY"]) delete process.env[key];

const ad = (id: string, company: string, extra: Partial<Ad>) => ({
  id, company, format: "single_image", archetypeNo: 1, hook: `${company} closes your books in 3 days`, hookType: "outcome", layout: "split_text_visual",
  visualDescription: `${company} product window on a calm background`, visualElements: `${company} logo, Visa card`, ocrText: `${company} closes your books in 3 days`, storageKey: `${id}.png`, ...extra,
}) as Ad;
const plan = (more: Partial<RunPlan>): RunPlan => ({ brief: "Ads for finance teams", kit: null, formats: [formatById("meta-1-1")], references: [], ...more });

// A remix keeps one layout, the reference's.
for (const [layout, expected] of [["split_text_visual", "split"], ["full_bleed_photo", "photo"], ["poster_type", "type"], ["left_text_block", "stack"], ["device_frame", "split"]] as const) {
  const plans = planAds(plan({ references: [toReference(ad("r", "Ramp", { layout }))] }));
  assert.deepEqual(plans.map((item) => item.layout), [expected, expected, expected, expected], layout);
}
// Several references: each ad follows its own.
const three = [ad("a", "Ramp", {}), ad("b", "Brex", { layout: "full_bleed_photo" }), ad("c", "Mews", { layout: "poster_type" })].map(toReference);
assert.deepEqual(planAds(plan({ references: three })).map((item) => item.layout), ["split", "photo", "type", "split"]);
// A follow-up keeps the layouts of the ads it changes.
assert.deepEqual(planAds(plan({ references: three, layouts: ["stack"] })).map((item) => item.layout), ["stack", "stack", "stack", "stack"]);
// A number ad needs a number in the reference, a quote ad a customer's words in the brand.
assert.equal(planAds(plan({ references: [toReference(ad("s", "Ramp", { archetypeNo: 3 }))] }))[0].layout, "stat");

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
  console.log("run ok");
}
void main();
