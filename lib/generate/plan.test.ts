import assert from "node:assert/strict";
import type { Ad } from "../types";
import type { BrandProof } from "../proof/proofs";
import { ctaChoices, pickCta } from "./cta";
import { dnaOf, planAsk, proofKeys, readPlan, type PlanInput } from "./plan";
import { fitting, stockOf } from "./readiness";
import { toReference } from "./references";
import { coerceBrandKit } from "./types";

const proof = (id: string, text: string, value: string): BrandProof => ({ id, kind: "number", text, value, person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true });
const ad = { id: "r", company: "Ramp", format: "single_image", archetypeNo: 7, hook: "Ramp closes your books in 3 days", hookType: "pain_cost", layout: "split_text_visual", visualDescription: "Ramp product window on a calm background", ocrText: "Ramp closes your books in 3 days", storageKey: "r.png" } as Ad;
const reference = toReference(ad);
const input: PlanInput = {
  brief: "Finance teams that want to close faster",
  facts: "Brand: Ledgerfen.",
  proofs: [proof("a", "Customers close the month in 4 days instead of 11", "4"), proof("b", "212 finance teams close with Ledgerfen", "212")],
  ads: [{ family: "stat", type: 3, reference: null }, { family: "split", type: 7, reference }],
};

// The followed ad reaches the plan as structure: what its hook is, never whose it is or what it said.
const dna = dnaOf(reference).join(" ");
assert.match(dna, /Hook: Pain and its cost/);
assert.match(dna, /Layout: Split text/);
for (const leak of ["Ramp", "3 days", "closes your books"]) assert.ok(!dna.includes(leak), leak);
assert.deepEqual(dnaOf(null), []);

const ask = planAsk(input);
assert.match(ask, /P1 \(number\): Customers close the month in 4 days instead of 11/);
assert.match(ask, /Ad 0: Number with a source/);
assert.match(ask, /Ad 1: .*It has a generated picture\./);
assert.ok(!ask.includes("Ramp"));
assert.match(planAsk({ ...input, proofs: [] }), /confirmed no facts/);
assert.deepEqual(proofKeys(input.proofs).map((item) => item.key), ["P1", "P2"]);

// The plan names a proof by its key; a layout without a picture gets no scene; an empty angle is no plan.
const plan = readPlan({ ads: [
  { ad: 1, angle: "Controllers lose the first week of every month to chasing spreadsheets, and it ends.", proof: "", opening: "Open with the week that is lost.", scene: "A controller at a desk late in the evening, a printed ledger beside the keyboard." },
  { ad: 0, angle: "Customers finish the month in four days where it took eleven, so the numbers reach management a week sooner.", proof: "p1", opening: "", scene: "A photo that a number ad never shows, described at length." },
] }, input);
assert.equal(plan[0]?.proofId, "a");
assert.equal(plan[0]?.scene, null);
assert.equal(plan[0]?.opening, null);
assert.equal(plan[1]?.proofId, null);
assert.match(plan[1]?.scene ?? "", /controller/);
assert.deepEqual(readPlan({ ads: [{ ad: 0, angle: "Too short", proof: "P9", opening: "", scene: "" }] }, input), [null, null]);
assert.deepEqual(readPlan(null, input), [null, null]);

// A button is one the brand uses or one that promises nothing. An invented offer is replaced.
const kit = (ctas: string[]) => coerceBrandKit({ name: "Cue", website: "https://cue.example", ctas });
assert.deepEqual(ctaChoices(kit(["Book a demo"])), ["Book a demo", "See how it works", "Learn more"]);
assert.deepEqual(ctaChoices(kit([])), ["Book a demo", "See how it works", "Learn more"]);
assert.equal(ctaChoices(kit(["Start free"]))[0], "Start free");
assert.equal(ctaChoices(kit([]), "Ads for RevOps. Goal: Free trial")[0], "Start free trial");
assert.equal(ctaChoices(kit(["Book a demo"]), "Invite finance leaders to our online session on 21 January", 10)[0], "Save your seat");
// What a crawl took for buttons: an arrow, the menu, the price switch. Only what says what to do is a button.
assert.deepEqual(ctaChoices(kit(["→ Find out more", "Integrations", "Platform", "1,500", "5,000"])), ["Find out more", "See how it works", "Learn more"]);
const buttons = ctaChoices(kit([]));
assert.equal(pickCta("Start free", buttons), "Book a demo");
assert.equal(pickCta("Download the demo", buttons), "Book a demo");
assert.equal(pickCta("learn more", buttons), "Learn more");
assert.equal(pickCta(null, ctaChoices(kit(["Start free"]))), "Start free");

{
  // A cover needs a document or a session in what was asked for; without one it would announce something that does not exist.
  const stock = stockOf(null, []);
  assert.equal(fitting("cover", stock, "Lead with the strongest number we can prove"), "headline");
  assert.equal(fitting("cover", stock, "Promote our 2027 benchmark report for finance leaders"), "cover");
}
console.log("plan ok");
