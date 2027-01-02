import assert from "node:assert/strict";
import { accessDecision, cappedPageSize, createApiKey, hashApiKey } from "./api-access";

const key = createApiKey();
assert.equal(key.secret.startsWith("bk_"), true);
assert.equal(key.hash, hashApiKey(key.secret));
assert.notEqual(key.hash, key.secret);
assert.equal(cappedPageSize(null), 24);
assert.equal(cappedPageSize("10"), 10);
assert.equal(cappedPageSize("25"), null);
assert.equal(cappedPageSize("0"), null);
assert.deepEqual(accessDecision({ minuteCount: 60, dayCount: 1, distinctAdsThisHour: 1 }), { limited: true, anomaly: false });
assert.deepEqual(accessDecision({ minuteCount: 1, dayCount: 2000, distinctAdsThisHour: 1 }), { limited: true, anomaly: false });
assert.deepEqual(accessDecision({ minuteCount: 1, dayCount: 1, distinctAdsThisHour: 401 }), { limited: false, anomaly: true });

console.log("api-access ok");
