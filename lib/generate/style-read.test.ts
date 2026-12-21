import assert from "node:assert/strict";
import { mergeStyle, readStyleAnswer } from "./style-read";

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

console.log("style-read ok");
