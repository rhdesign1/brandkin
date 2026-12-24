import assert from "node:assert/strict";
import { nearOnes } from "@/lib/generate/near";
import { stockOf } from "@/lib/generate/readiness";
import { pickReferences } from "@/lib/generate/references";
import { adPrompt, planAds } from "@/lib/generate/run";
import { blankKitFields, coerceBrandKit, formatById } from "@/lib/generate/types";
import { categoryOf, categoryText, HOOK_WORDS, LAYOUT_WORDS, tiltOf, type ReadAd } from "@/lib/radar/category";
import { colourName, hexColour, mainColour } from "@/lib/radar/colour";
import { facetOf } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

// Every code the library knows has words of its own.
for (const { code } of facetOf("hook_type")?.values ?? []) assert.ok(HOOK_WORDS[code], code);
for (const { code } of facetOf("layout")?.values ?? []) assert.ok(LAYOUT_WORDS[code], code);

assert.deepEqual(["#ffffff", "#0b0b0f", "#4c3df5", "#efe0c8", "#f4efe6", "#7c7c80", "nope"].map(hexColour), ["white", "black", "blue", "beige", "white", "grey", null]);
assert.ok(["red", "orange"].includes(colourName(228, 87, 46)));
const pixels = (parts: [number, number, number, number][]) => Buffer.from(parts.flatMap(([count, ...rgb]) => Array.from({ length: count }, () => rgb).flat()));
assert.equal(mainColour(pixels([[70, 255, 255, 255], [30, 20, 60, 230]])), "blue");
assert.equal(mainColour(pixels([[95, 255, 255, 255], [5, 20, 60, 230]])), "white");
assert.equal(mainColour(Buffer.alloc(0)), null);

const ad = (index: number, rest: Partial<ReadAd> = {}, structure: Partial<NonNullable<ReadAd["structure"]>> = {}): ReadAd => ({
  id: `r${index}`, competitorId: index % 3 ? "c1" : "c2", company: "Rival", platform: "linkedin", platformAdId: String(index), adLibraryUrl: null, format: "single_image", headline: "Secret words of the rival", introText: null, cta: null,
  mediaType: "image", mediaUrl: null, storageKey: `k${index}`, width: 1, height: 1, firstSeen: null, lastSeen: null, runDays: index * 3 || null, isActive: true, impressions: null, impressionsByCountry: [], targeting: [], payer: null, fetchedAt: "", ...rest,
  structure: { archetypeNo: 3, hookType: index % 2 ? "stat_number" : "question", layout: "split_text_visual", textDensity: null, ctaType: null, visualDescription: null, colour: "blue", ...structure },
});
const many = Array.from({ length: 24 }, (_, index) => ad(index));
const category = categoryOf(many, 3)!;
assert.deepEqual([category.ads, category.competitors, category.crowded?.kind, category.crowded?.code], [24, 2, "layout", "split_text_visual"]);
assert.deepEqual(category.longest.map((item) => item.days), [69, 66, 63, 60]);
assert.match(categoryText(category), /24 ads of this type by 2 competitors in your Radar\. 50% open with a question, 100% use text beside a picture and 100% are mostly blue\./);
// Too few ads, another type, or films say nothing.
assert.equal(categoryOf(many.slice(0, 4), 3), null);
assert.equal(categoryOf(many, 4), null);
assert.equal(categoryOf(many.map((item) => ({ ...item, mediaType: "video" as const })), 3), null);
// No warning on fewer than twenty ads, or on the ads of one company.
assert.equal(categoryOf(many.slice(0, 19), 3)?.crowded, null);
assert.equal(categoryOf(many.map((item) => ({ ...item, competitorId: "c1" })), 3)?.crowded, null);

const counter = tiltOf(category, "counter")!;
const follow = tiltOf(category, "follow")!;
assert.deepEqual([counter.layout, counter.colour, follow.colour, tiltOf(category, null), tiltOf(null, "counter")], ["split_text_visual", "blue", null, null, null]);
assert.match(counter.line, /Do not open that way/);
// Nothing the rival wrote, and not its name, is in what the copy model reads.
assert.ok(!/secret|rival/i.test(counter.line + follow.line + categoryText(category)));

// Standing out keeps the usual layout for last; fitting in puts it first.
const library = Array.from({ length: 12 }, (_, index) => ({ id: `l${index}`, company: `Co ${index}`, archetypeNo: 1, layout: index % 2 ? "split_text_visual" : "full_bleed_photo", hookType: "promise_outcome", format: "single image", platform: "LinkedIn", reviewStatus: "approved", storageKey: "k", visualTags: [] }) as unknown as Ad);
const kit = coerceBrandKit({ ...blankKitFields(), name: "Cue", website: "https://cuedesk.com", colors: [{ hex: "#ffffff", role: "background", surface: "light" }, { hex: "#4c3df5", role: "accent", usage: "cta" }, { hex: "#14151f", role: "text" }] })!;
const pick = (tilt: typeof counter | null) => pickReferences(library, { brief: "", kit, format: formatById("li-1-1"), request: { goal: null, archetypeNo: 1 }, count: 6, seed: "s", stock: stockOf(kit, []), tilt }).map((item) => item.layout);
assert.equal(pick(counter).filter((layout) => layout === "split_text_visual").length, 0);
assert.ok(pick(follow).filter((layout) => layout === "split_text_visual").length >= 5);

// Off the category's colour: the brand's own other ground is used.
const run = { brief: "Ads", kit, references: [], archetypeNo: 11, layouts: ["poster" as const], count: 1, formats: [formatById("li-1-1")] };
assert.equal(planAds(run)[0].params.ground, "full");
assert.equal(planAds({ ...run, tilt: counter })[0].params.ground, "dark");
assert.match(adPrompt({ ...run, tilt: counter }, planAds(run)[0], 0, 4), /another angle/);

// The same idea in other words is found by meaning.
assert.deepEqual([...nearOnes(["a", "b"], [[1, 0], [0, 1]], [[0.95, 0.1]])], ["a"]);
console.log("category ok");
