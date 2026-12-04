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
  hook: "Close the books without the scramble.",
  intro_text: "Finance teams ship the month-end pack the same day.",
  cta: "Book a demo",
  archetype_no: 11,
  hook_type: "promise_outcome",
  industry: "Finance software",
  visual_elements: ["typography_only", "not_a_tag"],
  tags: {},
  quality_score: 4,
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
assert.equal(ad.hookType, "promise_outcome");
assert.deepEqual(ad.visualTags, ["typography_only"]);
assert.equal(ad.visualElements, "not_a_tag");
assert.equal(validateAd(ad).length, 0);
console.log("candidate tests ok");
