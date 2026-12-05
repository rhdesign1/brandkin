import assert from "node:assert/strict";
import { admittedToLibrary } from "./approval";

assert.equal(admittedToLibrary({ sourceOrigin: "adsboard_export" }), true);
assert.equal(admittedToLibrary({ sourceOrigin: "linkedin_ad_library" }), false);
assert.equal(admittedToLibrary({ sourceOrigin: "linkedin_ad_library", approvedBy: "robin@example.com", approvedAt: null }), false);
assert.equal(
  admittedToLibrary({
    sourceOrigin: "meta_ad_library",
    approvedBy: "robin@example.com",
    approvedAt: "2026-12-05T00:00:00Z",
  }),
  true,
);

console.log("approval ok");
