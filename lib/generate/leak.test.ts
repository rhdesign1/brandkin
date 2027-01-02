import assert from "node:assert/strict";
import { namesCompany, namesOf, safeDescription, sharesWording } from "./leak";

assert.deepEqual(namesOf("Ramp Inc."), ["Ramp Inc.", "Ramp"]);
assert.deepEqual(namesOf("Cal.com"), ["Cal.com", "Cal"]);
assert.ok(namesCompany("The RAMP card", "Ramp"));
assert.ok(!namesCompany("A card in front of a wall", "Front"), "a plain word is not the company");
assert.ok(!namesCompany("Ramped-up contrast", "Ramp"));

assert.ok(sharesWording("Banner: close the books faster, now", ["Close the books faster"]));
assert.ok(!sharesWording("close the books", ["Close the books faster"]));

const ad = { company: "Ramp", texts: ["Close the books in 3 days", null] };
assert.equal(safeDescription("Photo of a desk, soft light.", ad), "Photo of a desk, soft light.");
assert.equal(safeDescription("Shows 3 charts", ad), null);
assert.equal(safeDescription('Headline "Save time" over a photo; product window below.', ad), "product window below.");
assert.equal(safeDescription("Close the books in a big font", ad), null);
assert.equal(safeDescription("", ad), null);
assert.equal(safeDescription(null, ad), null);
console.log("leak ok");
