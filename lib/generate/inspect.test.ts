import assert from "node:assert/strict";
import { cleanWords, wordIssues, type WordRules } from "@/lib/generate/ad-words";
import { readCritique, SCORES } from "@/lib/generate/critic";
import { isRepair, repairOf } from "@/lib/generate/inspect";
import { blankKitFields, coerceBrandKit, formatById, type GeneratedVariant } from "@/lib/generate/types";
import { mergeProofs } from "@/lib/proof/proofs";
import { defaultParams, type FamilyId } from "@/lib/render/families";
import type { AdExtras } from "@/lib/render/design";

const kit = coerceBrandKit({
  ...blankKitFields(), name: "Cue", website: "https://cuedesk.com", proof: ["62% faster replies", "3x more bookings"],
  quotes: [{ text: "We answer everyone from one inbox. Nothing slips through any more, even on Mondays.", name: "Jana Novak", role: "Head of Support", company: "Acme" }],
})!;
const [faster] = mergeProofs(kit, []).filter((proof) => proof.kind === "number");
const [quote] = mergeProofs(kit, []).filter((proof) => proof.kind === "quote");
// The person confirmed the first number and the quote, not the second number.
const rules: WordRules = { kit, proofs: mergeProofs(kit, [{ ...faster, verified: true }, { ...quote, verified: true }]), brief: "Ads for 14 regional teams", guard: { names: ["Front"], texts: ["Every message lands in one shared place"] } };
const ad = (family: FamilyId, rest: Partial<GeneratedVariant> = {}, extras: AdExtras = {}): GeneratedVariant => ({
  id: "a", hook: "", archetypeNo: 1, archetype: "", format: formatById("li-1-1"), headline: "One inbox for every channel", body: "", cta: "See it", colors: { bg: "#ffffff", fg: "#111111", accent: "#4c3df5" }, imagePrompt: "", imageUrl: null,
  providers: { copy: "openai", image: "mock" }, design: { family, params: defaultParams(family), extras, media: {} }, layout: family, ...rest,
});
const codes = (variant: GeneratedVariant) => wordIssues(variant, rules).map((issue) => issue.code);

assert.deepEqual(codes(ad("split", { headline: "Reply 62% faster", body: "Built for 14 regional teams." })), []);
// A number the person has not confirmed is a fault wherever it stands.
assert.deepEqual(codes(ad("split", { headline: "3x more bookings" })), ["number"]);
assert.deepEqual(codes(ad("checklist", {}, { items: ["All channels", "Set up in 9 minutes", "Phone built in", "One bill"] })), ["number"]);
assert.deepEqual(codes(ad("split", { body: "Better than Front." })), ["name"]);
assert.deepEqual(codes(ad("split", { headline: "Every message lands in one shared inbox" })), ["copied"]);
assert.deepEqual(codes(ad("stat", { headline: "Replies go out sooner" }, { stat: { figure: "62%", label: "faster replies", source: "Survey of 900 teams, 2026" } })), []);
assert.deepEqual(codes(ad("stat", {}, { stat: { figure: "3x", label: "more bookings", source: "cuedesk.com" } })), ["number"]);

const said = { quote: { name: "Jana Novak", role: "Head of Support", company: "Acme" } };
assert.deepEqual(codes(ad("quote", { headline: "Nothing slips through any more, even on Mondays.", cta: "" }, said)), []);
// Words nobody said, and real words under another name.
assert.deepEqual(codes(ad("quote", { headline: "Nothing slips through on any day.", cta: "" }, said)), ["quote"]);
assert.deepEqual(codes(ad("quote", { headline: "We answer everyone from one inbox.", cta: "" }, { quote: { name: "Petr Dvorak", role: "", company: "Acme" } })), ["quote"]);

// A line that may not be printed goes; another headline written for the ad takes its place.
const cleaned = cleanWords(ad("split", { headline: "3x more bookings", lines: ["Better than Front", "Book more from one inbox"], body: "Up 40% in a week.", cta: "Ask Front" }), rules);
assert.deepEqual([cleaned?.headline, cleaned?.body, cleaned?.cta], ["Book more from one inbox", "", "Learn more"]);
assert.equal(cleaned && wordIssues(cleaned, rules).length, 0);
assert.equal(cleanWords(ad("split", { headline: "3x more bookings", lines: ["4x more bookings"] }), rules), null);
assert.equal(cleanWords(ad("stat", {}, { stat: { figure: "3x", label: "more bookings", source: "" } }), rules), null);
assert.equal(cleanWords(ad("quote", { headline: "Made up." }, said), rules), null);

// The critic's answer.
const marks = (value: number, rest: Record<string, number> = {}) => ({ ...Object.fromEntries(SCORES.map((name) => [name, value])), ...rest });
const keep = { copy: "", picture: "", body: "keep", ground: "keep", anchor: "keep", align: "keep", headline: "keep" };
const params = defaultParams("split");
const read = (value: unknown, follows = true) => readCritique(value, { follows, params, source: { company: "Attio", texts: ["Customer relationship magic for growing teams"] } });
assert.equal(read({ scores: marks(4), problems: [], fixes: keep })?.passed, true);
assert.equal(read({ scores: marks(5, { clarity: 2 }), problems: [], fixes: keep })?.passed, false);
// Usable with a weak spot is shown; merely usable all round is not.
assert.equal(read({ scores: marks(4, { clarity: 3 }), problems: [], fixes: keep })?.passed, true);
assert.equal(read({ scores: marks(3), problems: [], fixes: keep })?.passed, false);
// How closely it follows the other ad never hides it.
assert.equal(read({ scores: marks(4, { fidelity: 1 }), problems: [], fixes: keep })?.passed, true);
// An ad without a picture gets no free mark for one.
assert.equal(readCritique({ scores: marks(3, { picture: 5, hierarchy: 4 }), problems: [], fixes: keep }, { follows: false, picture: false, params })?.passed, false);
// An ad that follows no other is not marked for how well it follows.
assert.equal(read({ scores: marks(5, { fidelity: 1 }), problems: [], fixes: keep }, false)?.passed, true);
assert.equal(read({ scores: { hierarchy: 4 }, problems: [], fixes: keep }), null);
const poor = read({ scores: marks(2, { picture: 4 }), problems: ["Flat"], fixes: { ...keep, copy: "Say who it is for, the way Attio does. Use customer relationship magic for growing teams.", ground: "dark", headline: "larger", body: "drop" } });
// What it says to the copywriter names nothing from the ad that was followed.
assert.ok(poor?.fixes.copy && !/Attio|magic/.test(poor.fixes.copy));
assert.deepEqual([poor?.fixes.params.ground, poor?.fixes.dropBody, (poor?.fixes.params.scale ?? 0) > 1], ["dark", true, true]);

// Repairs: code's findings come first, and an ad that passed is left alone.
const issue = (code: "overflow" | "contrast" | "font", blocking = true) => ({ code, message: "", blocking });
const tight = repairOf(ad("split", { body: "Long text." }), [issue("overflow")], null);
assert.deepEqual([tight.dropBody, tight.shorter, (tight.params.scale ?? 1) < 1], [true, true, true]);
assert.equal(repairOf(ad("checklist"), [issue("contrast")], null).params.ground, "dark");
assert.equal(isRepair(repairOf(ad("split"), [issue("font", false)], poor && { ...poor, passed: true })), false);
assert.equal(repairOf(ad("split", { imageUrl: "https://x.test/a.jpg", imagePrompt: "p" }), [], poor).picture, null);
assert.ok(repairOf(ad("split", { imageUrl: "https://x.test/a.jpg", imagePrompt: "p" }), [], poor && { ...poor, scores: { picture: 1 } }).picture);

{
  // An ad drawn in the places of the ad it follows, where its text does not fit or cannot be read, is drawn as its family
  // before anything else is tried: no smaller type, no other ground.
  const places = { ratio: 1, zones: [{ role: "headline" as const, box: { x: 0.1, y: 0.1, w: 0.8, h: 0.2 }, z: 1, align: "left" as const, tone: "fg" as const, size: 0.05, heavy: false, upper: false }] };
  const placed = (family: FamilyId) => { const made = ad(family, { body: "Long text." }); return { ...made, design: { ...made.design!, layout: places } }; };
  const cramped = repairOf(placed("split"), [issue("overflow")], null);
  assert.deepEqual([cramped.plain, cramped.shorter, cramped.dropBody, cramped.params.scale], [true, false, false, undefined]);
  assert.deepEqual([repairOf(placed("checklist"), [issue("contrast")], null).plain, repairOf(placed("checklist"), [issue("contrast")], null).params.ground], [true, undefined]);
  assert.equal(isRepair(cramped), true);
  // A critic who finds no order in it says the same; one who only wants other words leaves the places as they are.
  assert.equal(repairOf(placed("split"), [], poor).plain, true);
  assert.equal(repairOf(placed("split"), [], poor && { ...poor, scores: { ...poor.scores, hierarchy: 4, legibility: 4 } }).plain, false);
  assert.equal(repairOf(ad("split"), [issue("overflow")], null).plain, false);
}

console.log("inspect ok");
