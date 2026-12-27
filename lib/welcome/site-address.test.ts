import assert from "node:assert/strict";
import { checkProblem, readProblem, siteAddress } from "./site-address";

// What counts as an address.
assert.deepEqual(siteAddress("cuedesk.com"), { ok: true, host: "cuedesk.com" });
assert.deepEqual(siteAddress("  https://www.Cuedesk.com/pricing "), { ok: true, host: "cuedesk.com" });
assert.deepEqual(siteAddress("shop.example.co.uk"), { ok: true, host: "shop.example.co.uk" });
// A typo in the ending is still an address: only the network can say it leads nowhere.
assert.equal(siteAddress("cuedeskc.om").ok, true);
for (const wrong of ["", "cuedesk", "cue desk.com", "hello@cuedesk.com", "http://", "cuedesk.c", "-cue.com", "cue..com"]) {
  assert.equal(siteAddress(wrong).ok, false, `"${wrong}" is not an address`);
}

// A browser's words become one plain sentence; the site is named.
const typo = readProblem('page.goto: net::ERR_NAME_NOT_RESOLVED at https://cuedeskc.om/ Call log: - navigating to "https://cuedeskc.om/", waiting until "domcontentloaded"', "cuedeskc.om");
assert.equal(typo, "We can't find cuedeskc.om. Check the address for a typo.");
assert.equal(typo, checkProblem("not-found", "cuedeskc.om"));
assert.match(readProblem("page.goto: Timeout 25000ms exceeded.", "slow.com"), /slow\.com took too long/);
assert.match(readProblem("page.goto: net::ERR_CONNECTION_REFUSED at https://x.com/", "x.com"), /x\.com did not answer/);
assert.match(readProblem("page.goto: net::ERR_CERT_DATE_INVALID at https://x.com/", "x.com"), /security certificate/);
// A sentence the server wrote for people is kept as it is.
const parked = "cuedeskc.om looks like a parked domain, not a company site. Check the address.";
assert.equal(readProblem(parked, "cuedeskc.om"), parked);
// Anything else unreadable gets the general sentence, never the raw text.
for (const raw of ["TypeError: Cannot read properties of undefined (reading 'x')", "browserType.launch: Executable doesn't exist at /x", '{"error":"boom"}', "", null]) {
  const said = readProblem(raw, "x.com");
  assert.equal(said, "We could not read x.com. Try again, or use another page of the site.");
}
assert.match(readProblem(null, ""), /^We could not read the site\./);

console.log("ok site-address");
