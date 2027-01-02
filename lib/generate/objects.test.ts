import assert from "node:assert/strict";
import sharp from "sharp";
import { copySystem } from "./concept";
import { objectPrompt } from "./picture";
import { calmTone } from "./picture-tone";
import { planAsk, readPlan, type PlanInput } from "./plan";
import { planAds, withMadeObjects, type AdPlan, type RunPlan } from "./run";
import { coerceBrandKit, formatById, type BrandAsset } from "./types";
import { madeObjects } from "./visuals";
import { defaultParams } from "../render/families";

for (const key of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "HIGGSFIELD_API_KEY", "HF_KEY"]) delete process.env[key];

// On unless someone turns it off.
assert.equal(madeObjects({}), true);
assert.equal(madeObjects({ MADE_OBJECTS: "off" }), false);

const plan = (layout: AdPlan["layout"], more: Partial<AdPlan> = {}): AdPlan => ({ reference: null, archetypeNo: 1, wanted: layout, layout, params: defaultParams(layout), places: null, ...more });
const none = () => false;
const layoutsOf = (plans: AdPlan[]) => plans.map((item) => item.layout);
const kit = (more: Record<string, unknown> = {}) => coerceBrandKit({ name: "Cue", website: "https://cuedesk.com", colors: [{ hex: "#ffffff", role: "background", surface: "light", textOn: "#111111" }, { hex: "#2f6bff", role: "accent", usage: "cta" }], business: { assets: [] }, ...more })!;

// One ad in four shows a made object. An ad that is type alone gives its place first, so the brand's real screens stay.
const mixed = [plan("ui_crop"), plan("headline"), plan("stat"), plan("poster")];
const made = withMadeObjects(mixed, none, kit(), true);
assert.deepEqual(layoutsOf(made), ["ui_crop", "headline", "stat", "photo_overlay"]);
assert.deepEqual([made[3].object, made[3].instead?.layout, made[3].params.anchor, made[3].params.ground, made[3].places], [true, "poster", "top", "page", null]);
// With no type-only ad, the last ad that shows a picture does. Numbers, quotes, lists and tables are never given up.
assert.deepEqual(layoutsOf(withMadeObjects([plan("split"), plan("ui_crop"), plan("checklist"), plan("stat")], none, kit(), true)), ["split", "photo_overlay", "checklist", "stat"]);
assert.deepEqual(layoutsOf(withMadeObjects([plan("stat"), plan("quote"), plan("checklist"), plan("comparison")], none, kit(), true)), ["stat", "quote", "checklist", "comparison"]);
// Two in a set of eight, on two grounds; none in a set of three; none when it is off or the person chose the layouts.
const eight = withMadeObjects([...mixed, ...mixed], none, kit(), true);
assert.deepEqual(eight.flatMap((item, index) => (item.object ? [[index, item.params.ground]] : [])), [[5, "dark"], [7, "page"]]);
assert.deepEqual(layoutsOf(withMadeObjects(mixed.slice(0, 3), none, kit(), true)), ["ui_crop", "headline", "stat"]);
assert.deepEqual(withMadeObjects(mixed, none, kit(), false), mixed);
assert.deepEqual(withMadeObjects(mixed, () => true, kit(), true), mixed);
// A brand with a look of its own keeps the ground its own ads gave that place.
const house = { grounds: ["dark", "dark"], tones: {}, align: "center", upper: false, grid: false, picture: null, density: null, notes: "", signature: "s", readAt: "" };
const housed = withMadeObjects(mixed.map((item) => ({ ...item, params: { ...item.params, ground: "dark" as const } })), none, kit({ house }), true);
assert.deepEqual([housed[3].params.ground, housed[3].params.align], ["dark", "center"]);
// Without a model to make pictures nothing changes, so a set planned here is the set as before.
const asset = (more: Partial<BrandAsset>): BrandAsset => ({ key: "brand/u/screenshot-1.webp", kind: "screenshot", name: "Editor", mime: "image/webp", size: 1, addedAt: "2026-12-25T00:00:00.000Z", label: "Email editor", width: 900, height: 700, ...more });
const run = (more: Partial<RunPlan>): RunPlan => ({ brief: "Ads for support teams", kit: null, formats: [formatById("meta-1-1")], references: [], ...more });
assert.deepEqual(planAds(run({ archetypeNo: 11, kit: kit({ business: { assets: [asset({})] } }) })).some((item) => item.object), false);

// The plan is asked for the object, and its answer is kept for that ad only.
const input: PlanInput = { brief: "Ads for support teams", facts: "Cue answers customers on every channel.", proofs: [], ads: [{ family: "photo_overlay", type: 1, reference: null, shows: "object" }, { family: "headline", type: 11, reference: null }], made: false };
assert.match(planAsk(input), /Ad 0: .*It shows one made picture of a single object on the brand's colour/s);
const angle = "Support leads who lose calls after hours see every missed call answered on WhatsApp.";
const answer = { ads: [{ ad: 0, angle, proof: "", opening: "", visual: "S1", scene: "A black desk telephone with its receiver off the hook, the cord curling across the floor." }, { ad: 1, angle, proof: "", opening: "", visual: "", scene: "A red mailbox with its flag raised and its door open." }] };
assert.deepEqual(readPlan(answer, input).map((item) => [item?.scene ?? null, item?.visual ?? null]), [["A black desk telephone with its receiver off the hook, the cord curling across the floor.", null], [null, null]]);

// The picture: one object on the ad's own colour, the top left calm, and nothing an ad must not show.
const flat = objectPrompt("A small pile of crumpled sticky notes, pale grey, one of them bright.", "photo", { base: "#faf8f0" }, "#e90606", kit());
assert.match(flat, /^Photoreal studio picture/);
assert.match(flat, /one part of it in #e90606/);
assert.match(flat, /one smooth colour \(#faf8f0\) that fills the whole frame/);
assert.match(flat, /The top third of the frame is empty/);
assert.match(flat, /no people, no hands, no screens/);
const washed = objectPrompt("One closed paper envelope with a round seal.", "render", { base: "#fdfcfc", wash: ["#2f5bff", "#38bdf8", "#a78bfa"] }, null, kit());
assert.match(washed, /^Soft 3D render/);
assert.match(washed, /#fdfcfc washed with pale #2f5bff and #38bdf8/);
assert.doesNotMatch(washed, /one part of it in/);
assert.match(objectPrompt("A desk telephone.", "render", { base: "#0c0b0b", dark: true }, null, kit()), /faint warm glow on the floor/);
// The brand's name is never handed to a model that would try to write it.
assert.doesNotMatch(objectPrompt("A Cue branded headset lying on its side, matte black.", "render", { base: "#ffffff" }, null, kit()), /Cue/);

// The writer of such an ad is not asked what a photo shows.
assert.match(copySystem("photo_overlay"), /"picture":""/);
assert.doesNotMatch(copySystem("photo_overlay", [], false), /picture/);

// The ink for the line comes from the picture's own top.
(async () => {
  const picture = async (top: string, bottom: string) => `data:image/png;base64,${(await sharp({ create: { width: 40, height: 50, channels: 3, background: bottom } }).composite([{ input: await sharp({ create: { width: 40, height: 17, channels: 3, background: top } }).png().toBuffer(), left: 0, top: 0 }]).png().toBuffer()).toString("base64")}`;
  assert.equal(await calmTone(await picture("#eef4ff", "#101010")), "light");
  assert.equal(await calmTone(await picture("#0c0b0b", "#ffffff")), "dark");
  assert.equal(await calmTone("data:image/png;base64,AAAA"), null);
  assert.equal(await calmTone("/api/brand/assets/x.jpg"), null);
  console.log("objects ok");
})();
