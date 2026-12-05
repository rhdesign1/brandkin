import assert from "node:assert/strict";
import { isAdsboardExport, LIBRARY_REMOVAL_NOTE, scoutCandidateId } from "./library-removal";

assert.equal(scoutCandidateId("scout-688e409e-4fc3-4461-88bc-c64f172fb97e"), "688e409e-4fc3-4461-88bc-c64f172fb97e");
assert.equal(scoutCandidateId("ab-0080"), null);
assert.equal(scoutCandidateId("scout-not-a-uuid"), null);
assert.equal(isAdsboardExport({ sourceOrigin: "adsboard_export" }), true);
assert.equal(isAdsboardExport({ sourceOrigin: "linkedin_ad_library" }), false);
assert.equal(LIBRARY_REMOVAL_NOTE, "Removed from the library as slop.");
console.log("library-removal ok");
