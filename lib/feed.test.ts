import assert from "node:assert/strict";
import { appendAds, cardHeadline, creativeRatio } from "./feed";

assert.deepEqual(
  appendAds([{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "c" }]).map((item) => item.id),
  ["a", "b", "c"],
);
assert.equal(appendAds([{ id: "a" }], []).length, 1);
assert.equal(cardHeadline("  Publish updates  ", "single image"), "Publish updates");
assert.equal(cardHeadline("", "single image"), "Single image");
assert.equal(cardHeadline(null, "video"), "Video");
assert.equal(cardHeadline("  ", ""), "Ad");
assert.equal(creativeRatio({ width: 1280, height: 720, aspectRatio: "1:1", format: "single image" }), 1280 / 720);
assert.equal(creativeRatio({ width: null, height: null, aspectRatio: "4:5", format: "single image" }), 4 / 5);
assert.equal(creativeRatio({ width: null, height: null, aspectRatio: "other", format: "video", mediaType: "video" }), 9 / 16);
assert.equal(creativeRatio({ width: null, height: null, aspectRatio: null, format: "single image" }), 4 / 5);
console.log("feed tests ok");
