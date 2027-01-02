import assert from "node:assert/strict";
import { advertiserStatus, companyKey, ingestDecision } from "./advertisers";

assert.equal(companyKey("  UI Path "), "ui path");
assert.equal(companyKey("UiPath"), "uipath");
assert.equal(advertiserStatus("Certara"), "allow");
assert.equal(advertiserStatus("ebanx"), "allow");
assert.equal(advertiserStatus("Rapyd"), "allow");
assert.equal(advertiserStatus("Benchling"), "allow");
assert.equal(advertiserStatus("GitGuardian"), "block");
assert.equal(advertiserStatus("ss&c blue prism"), "block");
assert.equal(advertiserStatus("MoEngage"), "block");
assert.equal(advertiserStatus("Northwind"), "unknown");

assert.deepEqual(ingestDecision("UiPath"), { drop: false, fastTrack: true });
assert.deepEqual(ingestDecision("MoEngage"), { drop: true, fastTrack: false });
assert.deepEqual(ingestDecision("Northwind"), { drop: false, fastTrack: false });

console.log("advertisers ok");
