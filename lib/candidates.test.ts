import assert from "node:assert/strict";
import { candidateToAd, promotedAdId, type Candidate } from "./candidates";
import { validateAd } from "./validate";

const candidate: Candidate = {
  id: "11111111-1111-1111-1111-111111111111",
  status: "pending",
  company: "Northwind",
  company_url: "https://northwind.example",
  platform: "LinkedIn",
  source_url: "https://www.linkedin.com/ad-library/detail/99",
  platform_ad_id: "99",
  format: "single image",
  media_type: "image",
  storage_key: "candidates/northwind.jpg",
  width: 1080,
  height: 1080,
  crop_top: 0,
  crop_right: 12,
  crop_bottom: 0,
  crop_left: 12,
  hook: "Close the books without the scramble.",
  intro_text: "Finance teams ship the month-end pack the same day.",
  cta: "Book a demo",
  archetype_no: 11,
  hook_type: "promise_outcome",
  industry: "Finance software",
  visual_elements: ["typography_only", "not_a_tag"],
  tags: {},
  quality_score: 4,
  taste_score: null,
  fast_track: false,
  image_quality_score: null,
  image_quality_flags: [],
  slop_score: null,
  slop_traits: [],
  why_good: "One idea, readable type.",
  b2b_saas_evidence: "Sells to finance teams.",
  found_by: "scout",
  found_at: "2026-12-04T00:00:00Z",
  reviewed_at: null,
  review_note: null,
  promoted_ad_id: null,
};

const ad = candidateToAd(candidate);
assert.equal(ad.id, promotedAdId(candidate.id));
assert.equal(ad.source, "ad-scout");
assert.equal(ad.reviewStatus, "curated");
assert.equal(ad.mediaAvailable, true);
assert.equal(ad.storageKey, "candidates/northwind.jpg");
assert.equal(ad.cropLeft, 12);
assert.equal(ad.cropRight, 12);
assert.equal(ad.hookType, "promise_outcome");
assert.deepEqual(ad.visualTags, ["typography_only"]);
assert.equal(ad.visualElements, "not_a_tag");
assert.equal(validateAd(ad).length, 0);

const tagged = candidateToAd({
  ...candidate,
  id: "22222222-2222-2222-2222-222222222222",
  hook_type: null,
  tags: {
    secondary_archetype: 7,
    industry_code: "finance_spend",
    industryCode: "ignored_when_snake_wins",
    layout: "poster_type",
    hook_type: "stat_number",
    hook_type_2: "question",
    persona_tags: ["finance_cfo", "not_a_persona"],
    toneTags: ["calm_minimal", "calm_minimal", "warm_human", "technical_nerdy"],
    offer_type: "demo",
    visual_tags: ["person_single"],
    palette_hex: ["#112233", "nope"],
    archetype_confidence: "high",
    advertiser_stage: "scaleup",
  },
});
assert.equal(tagged.hookType, "stat_number");
assert.equal(tagged.secondaryArchetype, 7);
assert.equal(tagged.industryCode, "finance_spend");
assert.equal(tagged.layout, "poster_type");
assert.equal(tagged.hookType2, "question");
assert.deepEqual(tagged.personaTags, ["finance_cfo"]);
assert.deepEqual(tagged.toneTags, ["calm_minimal", "warm_human", "technical_nerdy"]);
assert.equal(tagged.offerType, "demo");
assert.deepEqual(tagged.visualTags, ["typography_only"]);
assert.deepEqual(tagged.paletteHex, ["#112233"]);
assert.equal(tagged.archetypeConfidence, "high");
assert.equal(tagged.advertiserStage, "scaleup");
assert.equal(validateAd(tagged).length, 0);
console.log("candidate tests ok");
