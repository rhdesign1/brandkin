import assert from "node:assert/strict";
import { isLowResolution, laplacianVariance, scoreGray } from "./image-quality";

assert.equal(isLowResolution("Meta", 338, 600), true);
assert.equal(isLowResolution("Meta", 600, 600), false);
assert.equal(isLowResolution("Meta", 800, 800), false);
assert.equal(isLowResolution("LinkedIn", 720, 900), true);
assert.equal(isLowResolution("LinkedIn", 1080, 1080), false);

function fill(width: number, height: number, pixel: (x: number, y: number) => number): Uint8Array {
  const gray = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) gray[y * width + x] = pixel(x, y);
  }
  return gray;
}

const sharp = fill(128, 128, (x, y) => ((x + y) % 2 === 0 ? 0 : 255));
assert.ok(laplacianVariance(sharp, 128, 128) > 1000);
const flat = fill(128, 128, () => 40);
assert.ok(laplacianVariance(flat, 128, 128) < 1);

const metaSmall = scoreGray({ platform: "Meta", width: 338, height: 600 });
assert.deepEqual(metaSmall.flags, ["low_res"]);
assert.equal(metaSmall.score, 60);

const linkedinOk = scoreGray({
  platform: "LinkedIn",
  width: 1080,
  height: 1080,
  gray: fill(1080, 1080, (x, y) => ((x * 3 + y * 5) % 17) * 15),
});
assert.equal(linkedinOk.flags.includes("low_res"), false);
assert.equal(linkedinOk.flags.includes("blurry"), false);

const blurry = scoreGray({
  platform: "LinkedIn",
  width: 1200,
  height: 1200,
  gray: fill(1200, 1200, (x, y) => Math.round(80 + 20 * Math.sin(x / 80) + 10 * Math.sin(y / 90))),
});
assert.equal(blurry.flags.includes("blurry"), true);
assert.equal(blurry.flags.includes("low_res"), false);

console.log("image-quality ok");
