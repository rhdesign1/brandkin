import assert from "node:assert/strict";
import { CHART_SIZE, rawBlueprint, rawChartBlueprint, FIXTURE_AD, FIXTURE_SIZE } from "@/lib/blueprint/fixture";
import { readBlueprint, type Blueprint } from "@/lib/blueprint/shape";
import type { BlueprintRow } from "@/lib/blueprint/store";
import type { BrandProof } from "@/lib/proof/proofs";
import { asExtras } from "@/lib/render/design";
import { editFields, withField } from "@/lib/render/edit";
import { familyOf } from "@/lib/render/families";
import { arrange, asLayout, canvasOf, contentOf, layoutOf, near } from "@/lib/render/layout";
import type { Ad } from "@/lib/types";
import { chartOf, readDraft, showsChange, vettedExtras, NO_GUARD } from "./concept";
import { toReference } from "./references";
import { planAds, type RunPlan } from "./run";
import { builtOf } from "./starts";
import { coerceBrandKit, formatById, type GeneratedVariant } from "./types";

/*
 * A remix keeps the ad it was made from. The case that showed it did not: an ad tagged "before / after" that is one line
 * over a line chart with a foot row came back as two columns of points with the button on top.
 */

for (const key of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "HIGGSFIELD_API_KEY", "HF_KEY"]) delete process.env[key];

const read = (raw: Record<string, unknown>, size: { width: number; height: number }): Blueprint => {
  const { blueprint, problem } = readBlueprint(raw, size, FIXTURE_AD);
  assert.ok(blueprint, problem ?? "");
  return blueprint;
};
const chartAd = read(rawChartBlueprint(), CHART_SIZE);

// 1. The layout goes by what the ad holds. Read, it has no columns, so it is a line over a picture; unread, its type is all there is.
assert.equal(familyOf({ archetypeNo: 2, layout: "left_text_block" }), "before_after");
assert.equal(familyOf({ archetypeNo: 2, layout: "left_text_block", blueprint: chartAd }), "stack");
assert.equal(familyOf({ archetypeNo: 6, layout: "left_text_block", blueprint: chartAd }), "stack");
// An ad that does hold two columns stays two columns, read or not.
const column = (id: string, left: number) => ({ id, role: "comparison_column", left, top: 500, right: left + 400, bottom: 1100, z: 1, align: "left", anchor: "top", colorRole: "fg", type: null });
const columns = read(rawBlueprint({ archetypeNo: 2, layoutCode: "comparison_columns", zones: [...(rawBlueprint().zones as unknown[]).slice(0, 2), column("l", 60), column("r", 520)], hierarchy: ["b", "l", "r", "a"] }), FIXTURE_SIZE);
assert.equal(familyOf({ archetypeNo: 2, layout: "comparison_columns", blueprint: columns }), "before_after");

// 2. A chart stands where the followed ad has its picture, takes the room of the number set at it, and nothing is laid over it.
const places = layoutOf(chartAd, "stack");
assert.ok(places);
const said = { family: "stack" as const, headline: "Customers answer when you message them.", body: "One inbox for every channel.", cta: "See how it works", media: {}, picture: false };
const chart = { figure: "196%", label: "higher response rates", base: "Before Cue", shape: "up" as const };
const content = contentOf({ ...said, extras: { chart } });
assert.deepEqual([content.chart, content.picture], [true, false]);
const canvas = canvasOf(1080, 1080);
const drawn = arrange(places, content, canvas);
assert.ok(drawn, "the followed ad's places hold a chart ad");
const [shot] = drawn.shots;
assert.equal(shot.kind, "chart");
assert.ok(shot.box.y <= 0.45 * 1080 && shot.box.y + shot.box.h >= 0.78 * 1080, "from the number at its head to its foot");
assert.ok(shot.box.x >= canvas.pad.left - 1 && shot.box.x + shot.box.w <= 1080 - canvas.pad.right + 1 && !shot.bleed, "inside the margins");
assert.equal(drawn.scrims.length, 0);
assert.ok(drawn.groups.every((group) => group.under === "ground"));
// The headline keeps its place at the top left, the closing line its place at the foot, and the button its corner.
const kinds = drawn.groups.map((group) => group.parts.map((part) => part.kind).join("+"));
assert.ok(kinds.includes("headline") && kinds.includes("body"), kinds.join(" | "));
const button = drawn.marks.find((mark) => mark.kind === "cta");
assert.ok(button && button.box.y > 0.8 * 1080 && button.box.x + button.box.w > 0.85 * 1080, "the button at the foot on the right");
// Without a picture and without a chart the layout is nothing; with a made picture it shows that instead.
assert.equal(arrange(places, contentOf({ ...said, extras: {} }), canvas), null);
assert.equal(arrange(places, contentOf({ ...said, extras: {}, picture: true }), canvas)?.shots[0].kind, "picture");
// The brand's screen in that place is a card in the text's column, not a band from edge to edge: the place stops at the margin
// the headline and the button keep. It takes the unused number's room too, so more of the screen shows.
{
  const screenAd = arrange(layoutOf(chartAd, "ui_crop")!, contentOf({ ...said, family: "ui_crop", extras: {}, media: { screen: { src: "x", width: 1600, height: 1000, focus: null } } }), canvas);
  assert.ok(screenAd);
  const [screen] = screenAd.shots;
  assert.deepEqual([screen.kind, screen.bleed], ["screen", false]);
  assert.ok(screen.box.x > 0.05 * 1080 && screen.box.x + screen.box.w < 0.96 * 1080, "inside the column");
  assert.ok(screen.box.y <= 0.45 * 1080, "up to the foot of the headline");
  // The text beside the button stops short of the button as it is drawn, whose words may need more than the followed ad's did.
  const foot = screenAd.groups.find((group) => group.parts.some((part) => part.kind === "body"));
  const press = screenAd.marks.find((mark) => mark.kind === "cta");
  assert.ok(foot && press && foot.parts[0].width <= press.box.x - foot.room.x && press.box.w >= said.cta.length * 0.55 * 3.4 * canvas.u);
}
// A photo that only just misses the edge, with no text column to line up with, still runs to it.
{
  const raw = rawBlueprint();
  const photo = read({ ...raw, zones: (raw.zones as Record<string, unknown>[]).map((zone) => (zone.id === "d" ? { ...zone, left: 30, right: 970 } : zone)) }, FIXTURE_SIZE);
  const plan = arrange(layoutOf(photo, "stack")!, contentOf({ ...said, extras: {}, picture: true }), canvasOf(1080, 1350));
  assert.ok(plan && plan.shots[0].box.x === 0 && plan.shots[0].bleed);
}
// A chart is only for a layout that shows a picture.
assert.equal(contentOf({ ...said, family: "headline", extras: { chart } }).chart, false);

// A short closing line set near the foot, with the chart close above it, gets the strip it stands in and stands in its middle,
// level with the button beside it. That is how the ad this was found on was read: its line had less room than any text needs.
{
  const raw = rawChartBlueprint();
  const tight = read({ ...raw, zones: (raw.zones as Record<string, unknown>[]).map((zone) => (zone.id === "g" ? { ...zone, top: 876, bottom: 905 } : zone)).concat([{ id: "i", role: "stat_label", left: 82, top: 795, right: 485, bottom: 816, z: 2, align: "left", anchor: "top", colorRole: "accent", type: { capHeight: 14, weight: "regular", case: "upper", lines: 1, tracking: "wide" } }]) }, CHART_SIZE);
  const plan = arrange(layoutOf(tight, "stack")!, content, canvas);
  assert.ok(plan, "the places still hold the ad");
  const foot = plan.groups.find((group) => group.parts.some((part) => part.kind === "body"));
  assert.equal(foot?.anchor, "middle");
  assert.ok(foot && foot.room.h >= 8 * canvas.u);
  // Two sentences where the followed ad has five words do not fit: the ad then keeps the layout and gives up that text.
  const long = contentOf({ ...said, body: "One welcome automation replaces the handoffs between tools, with hundreds of hours saved.", extras: { chart } });
  assert.equal(arrange(layoutOf(tight, "stack")!, long, canvas), null);
  assert.ok(arrange(layoutOf(tight, "stack")!, contentOf({ ...said, body: "", extras: { chart } }), canvas));
}

// 3. One size the places do not hold leaves them; the others keep them. It is kept with the ad.
assert.equal(near(places, 1080, 1080), true);
assert.equal(near({ ...places, not: [0.563] }, 1080, 1920), false);
assert.equal(near({ ...places, not: [0.563] }, 1080, 1080), true);
assert.deepEqual(asLayout({ ...places, not: [0.563, "x", 9] })?.not, [0.563]);

// 4. The chart is drawn from a true number, with words for what it measures, and says which way it went.
const proof = (text: string, value: string): BrandProof => ({ id: "p1", kind: "number", text, value, person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true });
const kit = coerceBrandKit({ name: "Cue", website: "https://cuedesk.com", colors: [{ hex: "#ffffff", role: "background", surface: "light", textOn: "#111111" }, { hex: "#4c3df5", role: "accent", usage: "cta" }], proof: ["196% higher response rates", "50% fewer inbound calls"] })!;
assert.deepEqual(chartOf(proof("196% higher response rates", "196%"), "higher response rates", kit), { figure: "196%", label: "higher response rates", base: "Before Cue", shape: "up" });
assert.equal(chartOf(proof("50% decrease in inbound calls", "50%"), "fewer inbound calls", kit)?.shape, "down");
// A number nothing explains is not drawn. Nor is a level: it has no before, and a line to it would claim one.
assert.equal(chartOf(proof("196% up", "196%"), undefined, kit), null);
assert.equal(chartOf(proof("99.7% average delivery rate", "99.7%"), "average delivery rate", kit), null);
for (const text of ["32% increase in sales from email", "Response rates have increased by 196%", "Close the month 3x faster", "Survey response: 30% → 85%", "From 11 days to 4", "Costs cut by a third, 33%", "Saves 12 hours a week", "+14 NPS points", "Inbound calls down by 50%", "Replies up 30% in a quarter"]) assert.equal(showsChange(text), true, text);
for (const text of ["99.7% average delivery rate", "Join 10,000+ making the switch", "More than 4,000 teams", "Up to 5 seats", "Less than 2 minutes to set up", "£249 a month", "A cutting-edge inbox for 5 channels", "Download in 3 clicks"]) assert.equal(showsChange(text), false, text);
// A writer cannot make one up: it is taken out of what a model wrote, and kept where the builder put it.
assert.equal(readDraft(JSON.stringify({ headlines: ["One inbox for every channel"], body: "", cta: "", chart })) ?.extras.chart, undefined);
assert.deepEqual(asExtras({ chart: { ...chart, shape: "sideways" } }).chart, chart);
// The check of a finished ad keeps the chart while its number is one the brand can stand behind, and drops it with any other.
assert.deepEqual(vettedExtras({ chart }, ["196% higher response rates"], NO_GUARD).chart, chart);
assert.equal(vettedExtras({ chart: { ...chart, figure: "210%" } }, ["196% higher response rates"], NO_GUARD).chart, undefined);

// 5. The set: a chart for each number the brand has, in the followed ad's places; the rest keep the layout.
const ad = { id: "lib-1", company: "Other", archetypeNo: 2, layout: "left_text_block", hook: "A line", hookType: "contrast_pair", format: "image", storageKey: "ads/x.jpg", mediaAvailable: true, reviewStatus: "approved", visualTags: [] } as unknown as Ad;
const reference = toReference(ad, chartAd);
assert.equal(reference.family, "stack");
const run = (more: Partial<RunPlan> = {}): RunPlan => ({ brief: "", kit, formats: [formatById("meta-1-1")], references: [reference], ...more });
const plans = planAds(run());
assert.deepEqual(plans.map((item) => Boolean(item.chart)), [true, true, false, false], "two numbers, two charts");
assert.deepEqual(plans.slice(0, 2).map((item) => [item.layout, Boolean(item.places)]), [["stack", true], ["stack", true]]);
// Unread, the same ad still comes out as its tag: reading it is what lets the new ads follow it.
assert.deepEqual(planAds(run({ references: [toReference(ad, null)] })).map((item) => item.layout), ["before_after", "before_after", "before_after", "before_after"]);
// "Looser" keeps the type and not the composition, so no chart; a brand without a number has none to draw.
assert.equal(planAds(run({ tightness: "looser" })).some((item) => item.chart), false);
assert.equal(planAds(run({ kit: coerceBrandKit({ name: "Cue", website: "https://cuedesk.com", colors: [] }) })).some((item) => item.chart), false);

// 6. A picked ad nobody has read is read now, once; a kept reading is used as it is; one marked wrong is not asked for again.
(async () => {
  const row = (status: BlueprintRow["status"], blueprint: Blueprint | null): BlueprintRow => ({ ad_id: ad.id, status, blueprint, archetype_no: blueprint?.archetypeNo ?? null } as BlueprintRow);
  let asked = 0;
  const reader = async () => { asked += 1; return chartAd; };
  process.env.ANTHROPIC_API_KEY = "test";
  assert.equal(await builtOf(ad, new Map(), reader), chartAd);
  assert.equal(await builtOf(ad, new Map([[ad.id, row("extracted", chartAd)]]), reader), chartAd);
  assert.equal(await builtOf(ad, new Map([[ad.id, row("wrong", chartAd)]]), reader), null);
  assert.equal(await builtOf({ ...ad, format: "video" } as Ad, new Map(), reader), null);
  assert.equal(asked, 1);
  delete process.env.ANTHROPIC_API_KEY;

  // 7. In the editor the chart's number and words can be changed; another number is no longer the verified one.
  const variant = { id: "v", hook: "", archetypeNo: 2, archetype: "", headline: said.headline, body: said.body, cta: said.cta, format: formatById("meta-1-1"), colors: { bg: "#ffffff", fg: "#111111", accent: "#4c3df5" }, imagePrompt: "", imageUrl: null, providers: { copy: "mock", image: "chart" }, design: { family: "stack", params: plans[0].params, extras: { chart }, media: {}, proofs: ["p1"], layout: places } } as unknown as GeneratedVariant;
  assert.deepEqual(editFields(variant).filter((field) => field.id.startsWith("chart.")).map((field) => field.value), ["196%", "higher response rates", "Before Cue"]);
  const changed = withField(variant, "chart.figure", "210%").design;
  assert.deepEqual([changed?.extras.chart?.figure, changed?.proofs], ["210%", undefined]);
  console.log("follow ok");
})().catch((error) => { console.error(error); process.exit(1); });
