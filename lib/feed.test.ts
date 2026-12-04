import assert from "node:assert/strict";
import { appendAds, cardHeadline } from "./feed";

assert.deepEqual(
  appendAds([{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "c" }]).map((item) => item.id),
  ["a", "b", "c"],
);
assert.equal(appendAds([{ id: "a" }], []).length, 1);
assert.equal(cardHeadline("  Publish updates  ", "single image"), "Publish updates");
assert.equal(cardHeadline("", "single image"), "Single image");
assert.equal(cardHeadline(null, "video"), "Video");
assert.equal(cardHeadline("  ", ""), "Ad");
console.log("feed tests ok");
