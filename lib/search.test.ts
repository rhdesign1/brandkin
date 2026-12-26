import assert from "node:assert/strict";
import { href, parseFilters, serialize } from "./filters";
import { briefPick, canOpenAd, matches, queryAds, similarity } from "./search";
import type { Ad, Filters } from "./types";
import { emptyAd } from "./validate";

function ad(partial: Partial<Ad> & { id: string }): Ad {
  return {
    ...emptyAd(partial.id),
    source: "adsboard export",
    sourceOrigin: "adsboard_export",
    reviewStatus: "reviewed",
    dateAdded: "2026-12-01",
    ...partial,
  };
}

const ads: Ad[] = [
  ad({
    id: "fx-quartr",
    company: "Quartr",
    platform: "LinkedIn",
    archetypeNo: 10,
    hook: "Webinar for CFOs",
    hookType: "event_invite",
    industryCode: "finance_spend",
    personaTags: ["finance_cfo"],
    visualTags: ["people_group"],
    backgroundStyle: "dark_solid",
    textDensity: "medium",
    offerType: "webinar_event",
    qualityScore: 4,
    runDays: 10,
  }),
  ad({
    id: "fx-deel",
    company: "Deel",
    platform: "LinkedIn",
    archetypeNo: 13,
    hook: "Trusted by teams",
    hookType: "social_proof_brag",
    industryCode: "hr_payroll",
    visualTags: ["logo_wall"],
    backgroundStyle: "light_solid",
    textDensity: "minimal",
    qualityScore: 5,
    runDays: 20,
  }),
  ad({
    id: "fx-deel-var",
    company: "Deel",
    platform: "LinkedIn",
    archetypeNo: 13,
    hook: "Trusted by teams, blue",
    visualTags: ["logo_wall"],
    backgroundStyle: "light_solid",
    textDensity: "minimal",
    variantOf: "fx-deel",
    qualityScore: 3,
  }),
  ad({
    id: "fx-ut",
    company: "UserTesting",
    platform: "Meta",
    format: "video",
    mediaType: "video",
    archetypeNo: 7,
    hook: "Stop guessing. Start watching.",
    hookType: "contrast_pair",
    personaTags: ["marketing"],
    visualTags: ["ui_screenshot"],
    toneTags: ["provocative_bold"],
    runDays: 50,
    qualityScore: 4,
  }),
  ad({
    id: "fx-ramp",
    company: "Ramp",
    hook: "We cut close to three days",
    hookType: "customer_quote",
    offerType: "free_trial",
    industryCode: "finance_spend",
    qualityScore: 5,
    runDays: 70,
  }),
  ad({
    id: "fx-hidden",
    company: "Hidden Co",
    hook: "Rejected line",
    reviewStatus: "rejected",
    archetypeNo: 11,
  }),
  ad({
    id: "fx-low",
    company: "Blurry Co",
    hook: "Can you read this",
    qualityFlags: ["low_res"],
    archetypeNo: 11,
  }),
  ad({
    id: "fx-secondary",
    company: "Side Co",
    archetypeNo: 5,
    secondaryArchetype: 10,
    hook: "A UI aside",
    qualityScore: 3,
  }),
  ad({
    id: "fx-type",
    company: "Type Co",
    visualTags: ["typography_only", "big_number"],
    hook: "Just type",
    archetypeNo: 11,
  }),
];

function ids(filters: Partial<Filters>): string[] {
  const base = parseFilters({});
  return queryAds(ads, { ...base, ...filters }).ads.map((item) => item.id);
}

const brandProof = ids({
  archetype: [13],
  visual: ["logo_wall"],
  visualMode: "all",
  background: ["light_solid"],
  density: ["none", "minimal"],
});
assert.deepEqual(brandProof.sort(), ["fx-deel", "fx-deel-var"]);

const webinar = ids({ archetype: [10], persona: ["finance_cfo"], visual: ["people_group", "person_single"] });
assert.deepEqual(webinar, ["fx-quartr"]);

const contrast = ids({
  hook: ["contrast_pair", "contrarian_claim"],
  persona: ["marketing"],
  visual: ["ui_screenshot"],
  tone: ["corporate_safe"],
  toneMode: "none",
  minRun: 45,
});
assert.deepEqual(contrast, ["fx-ut"]);

assert.ok(ids({ q: "three days" }).includes("fx-ramp"));
assert.deepEqual(ids({ q: "deel" }).sort(), ["fx-deel", "fx-deel-var"]);
assert.ok(!ids({}).includes("fx-hidden"));
assert.ok(!ids({}).includes("fx-low"));
assert.ok(ids({ includeFlagged: true }).includes("fx-low"));

const arch = ids({ archetype: [10] });
assert.equal(arch[0], "fx-quartr");
assert.ok(arch.includes("fx-secondary"));

assert.deepEqual(ids({ company: "Deel", collapse: true }), ["fx-deel"]);
assert.equal(queryAds(ads, { ...parseFilters({}), company: "Deel", collapse: true }).ads[0].variantCount, 1);
assert.deepEqual(ids({ company: "Deel", maxPerCompany: 1 }), ["fx-deel"]);

const nonePeople = ids({ visual: ["person_single", "people_group"], visualMode: "none" });
assert.ok(!nonePeople.includes("fx-quartr"));
assert.ok(nonePeople.includes("fx-deel"));

const allType = matches(ads.find((item) => item.id === "fx-type")!, {
  ...parseFilters({}),
  visual: ["typography_only", "big_number"],
  visualMode: "all",
});
assert.equal(allType, true);

const counted = queryAds(ads, { ...parseFilters({}), industry: ["finance_spend"] });
const hooks = new Map(counted.counts.hook_type.map((item) => [item.value, item.n]));
assert.equal(hooks.get("event_invite"), 1);
assert.equal(hooks.get("customer_quote"), 1);

const round = parseFilters(new URLSearchParams(serialize({
  ...parseFilters({}),
  q: "figma",
  archetype: [11, 13],
  visual: ["logo_wall"],
  visualMode: "all",
  platform: ["LinkedIn"],
  minRun: 45,
  brief: true,
  sort: "quality",
})));
assert.equal(round.q, "figma");
assert.deepEqual(round.archetype, [11, 13]);
assert.equal(round.visualMode, "all");
assert.equal(round.brief, true);
assert.equal(round.minRun, 45);
assert.ok(href(round).startsWith("/?"));

const hidden = ads.find((item) => item.id === "fx-hidden")!;
assert.equal(canOpenAd(hidden, parseFilters({})), false);
assert.equal(canOpenAd(hidden, parseFilters({ status: "rejected" })), true);
assert.equal(matches(hidden, parseFilters({})), false);
assert.equal(matches(hidden, parseFilters({ status: "rejected" })), true);

const stray = ad({
  id: "fx-stray",
  source: "linkedin ad library",
  sourceOrigin: "linkedin_ad_library",
  company: "Stray",
  hook: "Inserted directly",
});
assert.equal(matches(stray, parseFilters({})), false);
assert.equal(canOpenAd(stray, parseFilters({})), false);
const signed = ad({
  id: "fx-signed",
  source: "ad-scout",
  sourceOrigin: "linkedin_ad_library",
  approvedBy: "robin@example.com",
  approvedAt: "2026-12-05T00:00:00Z",
  company: "Signed",
  hook: "Approved in the inbox",
});
assert.equal(matches(signed, parseFilters({})), true);
assert.equal(canOpenAd(signed, parseFilters({})), true);
const sloppy = ad({
  id: "fx-slop",
  company: "Template Co",
  hook: "Generic",
  slopScore: 0.8,
  slopTraits: ["pill_badge"],
});
assert.equal(matches(sloppy, parseFilters({})), false);
assert.equal(matches(sloppy, parseFilters({ slop: "1" })), true);

const brief = briefPick(ads.filter((item) => item.reviewStatus !== "rejected"), 6);
assert.equal(brief.length, 6);
assert.equal(new Set(brief.map((item) => item.company)).size >= 4, true);

const structure = similarity(ads[0], ads[7], "structure");
assert.ok(structure > 0);

console.log("search tests ok");
