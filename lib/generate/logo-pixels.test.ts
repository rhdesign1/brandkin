import assert from "node:assert/strict";
import { adLogo, cardLogo, logoKey } from "./ad-logo";
import { readLogo } from "./logo-pixels";
import { coerceBrandKit } from "./types";

const W = 60;
const H = 30;
type Ink = [number, number, number, number];
/** A picture from a function of the place. */
function draw(at: (x: number, y: number) => Ink): Uint8ClampedArray {
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) out.set(at(x, y), (y * W + x) * 4);
  return out;
}
const pixel = (data: Uint8ClampedArray, x: number, y: number) => Array.from(data.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
const none: Ink = [0, 0, 0, 0];
const bar = (x: number, y: number) => x > 20 && x < 40 && y > 10 && y < 20;
const plate = (x: number, y: number) => x > 4 && x < 56 && y > 3 && y < 27;

// Cue: a violet bubble with white letters. On a dark ground the bubble turns white and the letters are cut out.
const bubble = readLogo(draw((x, y) => (bar(x, y) ? [255, 255, 255, 255] : plate(x, y) ? [76, 61, 245, 255] : none)), W, H)!;
assert.equal(bubble.tone, "plate");
assert.deepEqual(pixel(bubble.light, 8, 6), [255, 255, 255, 255]);
assert.equal(pixel(bubble.light, 30, 15)[3], 0);
assert.equal(pixel(bubble.light, 0, 0)[3], 0);

// A dark wordmark turns white as it is.
const word = readLogo(draw((x, y) => (bar(x, y) ? [17, 17, 17, 255] : none)), W, H)!;
assert.equal(word.tone, "dark");
assert.deepEqual(pixel(word.light, 30, 15), [255, 255, 255, 255]);
assert.equal(word.dark, null);

// A white logo with a colored dot is ready for dark grounds and gets a dark version for light ones; the dot keeps its color.
const white = readLogo(draw((x, y) => (bar(x, y) ? [255, 255, 255, 255] : x > 44 && x < 50 && y > 10 && y < 20 ? [255, 80, 0, 255] : none)), W, H)!;
assert.equal(white.tone, "light");
assert.deepEqual(pixel(white.light, 47, 15), [255, 80, 0, 255]);
assert.deepEqual(pixel(white.dark!, 30, 15), [17, 17, 17, 255]);

// A JPG on white: the white around the mark is paper, not logo.
const jpg = readLogo(draw((x, y) => (bar(x, y) ? [200, 20, 20, 255] : [255, 255, 255, 255])), W, H)!;
assert.equal(jpg.tone, "dark");
assert.equal(pixel(jpg.light, 2, 2)[3], 0);
assert.equal(pixel(jpg.light, 30, 15)[3], 255);

assert.equal(readLogo(draw(() => none), W, H), null);

const logo = { primary: "https://x.y/a.png", light: "data:l", dark: null, icon: null, madeFrom: "https://x.y/a.png" };
assert.deepEqual(adLogo(logo, true), { src: "data:l", chip: false });
assert.deepEqual(adLogo(logo, false), { src: "https://x.y/a.png", chip: false });
// Another logo was uploaded since: the old white version is not used for it.
assert.deepEqual(adLogo({ ...logo, primary: "data:image/png;base64,new" }, true), { src: "data:image/png;base64,new", chip: true });
assert.equal(adLogo({ primary: null, light: "data:l", dark: null, icon: null }, true), null);
assert.match(adLogo({ primary: `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg width="4"></svg>')}`, light: null, dark: null, icon: null }, false)!.src, /xmlns/);
assert.ok(logoKey("x".repeat(9000)).length < 80);

// An ad made before the brand had a logo prints the one it has now.
const kit = coerceBrandKit({ name: "Cue", logo })!;
assert.equal(cardLogo(kit, null)?.primary, "https://x.y/a.png");
assert.equal(cardLogo(null, "https://x.y/old.png")?.primary, "https://x.y/old.png");
assert.equal(cardLogo(null, null), null);
console.log("logo ok");
