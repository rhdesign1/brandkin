import assert from "node:assert/strict";
import { candidateToAd, type Candidate } from "./candidates";
import { companyStages, stageOf } from "./company-stage";
import { facetOf, valueLabel } from "./taxonomy";

// Every company's stage is a value of the Stage facet.
const codes = new Set((facetOf("advertiser_stage")?.values ?? []).map((value) => value.code));
const rows = companyStages();
assert.ok(rows.length > 200, "the library's companies are listed");
for (const [company, stage] of rows) assert.ok(codes.has(stage), `${company}: ${stage}`);

// A company is found whatever its case and spacing; one nobody listed has no stage.
assert.equal(stageOf("Ramp"), "enterprise");
assert.equal(stageOf("  attio "), "scaleup");
assert.equal(stageOf("CAL.COM"), "seed_early");
assert.equal(stageOf("Otter.ai  -  AI Meeting Agent"), "scaleup");
assert.equal(stageOf("A company nobody listed"), null);
assert.equal(stageOf(null), null);

// The filter reads as Robin's reference does.
assert.deepEqual(["seed_early", "scaleup", "enterprise"].map((code) => valueLabel("advertiser_stage", code)), ["Early-stage", "Scale-up", "Late-stage / Enterprise"]);

// An ad approved from the inbox takes its company's stage when the scout gave none, and keeps the scout's when it did.
const candidate = {
  id: "22222222-2222-2222-2222-222222222222",
  status: "pending",
  company: "Notion",
  company_url: null,
  platform: "LinkedIn",
  source_url: "https://www.linkedin.com/ad-library/detail/77",
  platform_ad_id: "77",
  format: "single image",
  media_type: "image",
  storage_key: "candidates/notion.jpg",
  width: 1080,
  height: 1080,
  crop_top: 0,
  crop_right: 0,
  crop_bottom: 0,
  crop_left: 0,
  hook: "One workspace.",
  intro_text: null,
  cta: null,
  archetype_no: null,
  hook_type: null,
  industry: null,
  visual_elements: [],
  tags: {},
  quality_score: null,
  taste_score: null,
  fast_track: false,
  image_quality_score: null,
  image_quality_flags: [],
  slop_score: null,
  slop_traits: [],
  why_good: null,
  b2b_saas_evidence: null,
  found_by: "scout",
  found_at: "2026-12-04T00:00:00Z",
  reviewed_at: null,
  review_note: null,
  promoted_ad_id: null,
} satisfies Candidate;
assert.equal(candidateToAd(candidate).advertiserStage, "enterprise");
assert.equal(candidateToAd({ ...candidate, tags: { advertiser_stage: "scaleup" } }).advertiserStage, "scaleup");
assert.equal(candidateToAd({ ...candidate, company: "A company nobody listed" }).advertiserStage, null);

console.log("company stage tests ok");
