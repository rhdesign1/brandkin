import assert from "node:assert/strict";
import type { Ad } from "../types";
import type { BrandProof } from "../proof/proofs";
import { ctaChoices, pickCta } from "./cta";
import { dnaOf, planAsk, proofKeys, readPlan, type PlanInput } from "./plan";
import { fitting, stockOf } from "./readiness";
import { toReference } from "./references";
import { coerceBrandKit } from "./types";
import { fitFrame, focalOf, pictureFor, pictured, picturesFor, shownBy, visualKeys } from "./visuals";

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
{
  // The brand's own pictures reach the plan by key, and each ad is told which kind its layout shows.
  const visuals = visualKeys({
    screens: [{ src: "/s1", label: "Email editor with a launch design", feature: "Email editor" }, { src: "/s2", label: "Automation flow builder", feature: "" }],
    pictures: [{ src: "/v1", width: 1600, height: 1000, focus: null, label: "Silver ring on white sand", feature: "", kind: "photo" }],
  });
  assert.deepEqual(visuals.map((item) => item.key), ["S1", "S2", "V1"]);
  const shown: PlanInput = { ...input, made: false, visuals, ads: [{ family: "ui_crop", type: 5, reference: null, shows: "screen" }, { family: "split", type: 7, reference: null, shows: "picture" }, { family: "split", type: 7, reference: null }] };
  const asked = planAsk(shown);
  assert.match(asked, /S1 \(product screen\): Email editor with a launch design\. Shows: Email editor/);
  assert.match(asked, /V1 \(picture\): Silver ring on white sand/);
  assert.match(asked, /Ad 0: .*an S key\./);
  assert.match(asked, /Ad 1: .*a V key\./);
  // No picture is made, so no ad is told it has one.
  assert.match(asked, /Ad 2: .*It has no picture\./);
  assert.ok(!asked.includes("generated picture"));
  const angle = "Marketers who rebuild every launch email by hand get a design that is ready when the product is.";
  const read = readPlan({ ads: [
    { ad: 0, angle, proof: "", opening: "", visual: "s2", scene: "" },
    // A screen where the layout shows a photo, and a picture for a layout that shows none, are not taken.
    { ad: 1, angle, proof: "", opening: "", visual: "S1", scene: "A marketer at a desk with two monitors and a cold coffee." },
    { ad: 2, angle, proof: "", opening: "", visual: "V1", scene: "A marketer at a desk with two monitors and a cold coffee." },
  ] }, shown);
  assert.deepEqual(read.map((item) => [item?.visual, item?.scene]), [["S2", null], [null, null], [null, null]]);

  // Which layout a brand's pictures can fill: a wide photo of modest size never runs edge to edge.
  const large = { src: "/v1", width: 1600, height: 1000, focus: { x: 0.2, y: 0.4, w: 0.4, h: 0.4 }, label: "", feature: "", kind: "photo" as const };
  const modest = { ...large, src: "/v2", width: 1220, height: 640 };
  assert.deepEqual(picturesFor("photo_overlay", [large, modest]).map((item) => item.src), ["/v1"]);
  assert.deepEqual(picturesFor("split", [large, modest]).map((item) => item.src), ["/v1", "/v2"]);
  assert.equal(pictured("photo_overlay", { screens: [], pictures: [modest] }, false), "split");
  assert.equal(pictured("photo_overlay", { screens: [{ src: "/s1", label: "" }], pictures: [] }, false), "ui_crop");
  assert.equal(pictured("photo_overlay", { screens: [], pictures: [] }, false), "poster");
  assert.equal(pictured("stack", { screens: [], pictures: [] }, false), "headline");
  assert.equal(pictured("stack", { screens: [], pictures: [] }, true), "stack");
  // The plan's choice is taken when the layout can show it; else each picture in turn.
  const both = { screens: [], pictures: [large, modest] };
  assert.equal(pictureFor("split", both, 0, "V2")?.src, "/v2");
  assert.equal(pictureFor("photo_overlay", both, 0, "V2")?.src, "/v1");
  assert.equal(pictureFor("split", both, 1)?.src, "/v2");
  assert.equal(pictureFor("split", { screens: [], pictures: [] }, 0), null);
  assert.deepEqual(focalOf(large), { x: 0.4, y: 0.6 });
  assert.equal(shownBy("ui_crop", false, { screens: [{ src: "/s1", label: "" }], pictures: [] }), "screen");
  assert.equal(shownBy("headline", false, both), null);
  assert.equal(shownBy("split", true, both), "picture");
  // A phone's screen stands in a phone, a wide screen never does, and any other frame is kept.
  assert.equal(fitFrame("browser", { width: 900, height: 1950 }), "phone");
  assert.equal(fitFrame("phone", { width: 1920, height: 1313 }), "card");
  assert.equal(fitFrame("browser", { width: 1920, height: 1313 }), "browser");
  assert.equal(fitFrame("phone", { width: 842, height: 1100 }), "phone");
}
console.log("plan ok");
