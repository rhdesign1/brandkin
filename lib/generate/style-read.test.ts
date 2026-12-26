import assert from "node:assert/strict";
import { mergeStyle, readStyleAnswer, readUploadAnswer, uploadReference } from "./style-read";

assert.deepEqual(readStyleAnswer('{"kind":"photography","notes":"Warm daylight photos, lots of white space."}'), { kind: "photography", notes: "Warm daylight photos, lots of white space." });
assert.deepEqual(readStyleAnswer('```json\n{"kind":"poster","notes":"Bold flat colour."}\n```'), { kind: "mixed", notes: "Bold flat colour." });
assert.equal(readStyleAnswer('{"kind":"3d"}'), null);
assert.equal(readStyleAnswer("not json"), null);
assert.equal(readStyleAnswer(null), null);

const site = { kind: "product-ui" as const, notes: "Clean product screens.", references: ["a.png"] };
const merged = mergeStyle(site, { kind: "illustration", notes: "Flat illustrations." });
assert.equal(merged.kind, "illustration");
assert.equal(merged.notes, "Match the company's own ads: Flat illustrations. Clean product screens.");
assert.deepEqual(merged.references, ["a.png"]);
assert.equal(mergeStyle(site, null), site);

// How each upload is built, in the library's codes; made-up codes, numbers and quoted words are dropped.
const uploads = readUploadAnswer('{"kind":"mixed","notes":"x","ads":[{"archetypeNo":6,"layout":"comparison_columns","hookType":"nope","look":"Two columns side by side."},{"archetypeNo":99,"layout":"made_up"},{"archetypeNo":3,"layout":"poster_type","look":"Huge 48% on black"}]}');
assert.deepEqual(uploads.map((item) => [item.archetypeNo, item.layout, item.hookType, item.visualDescription]), [[6, "comparison_columns", null, "Two columns side by side."], [3, "poster_type", null, null]]);
assert.equal(uploadReference(uploads[0], 0).company, "");
assert.deepEqual(readUploadAnswer("nothing"), []);

console.log("style-read ok");
