import assert from "node:assert/strict";
import { fontMime, readFontName, uploadedFaces, withFontFiles } from "@/lib/generate/font-files";
import { coerceBrandKit, type BrandAsset } from "@/lib/generate/types";

assert.deepEqual(readFontName("Satoshi-SemiBold.woff2"), { family: "Satoshi", weight: 600, variable: false });
assert.deepEqual(readFontName("Inter[wght].ttf"), { family: "Inter", weight: null, variable: true });
assert.deepEqual(readFontName("ABCDiatypeVF.woff2"), { family: "ABCDiatype", weight: null, variable: true });
assert.deepEqual(readFontName("Roboto_Slab-ExtraBold.ttf"), { family: "Roboto Slab", weight: 800, variable: false });
assert.equal(readFontName("Bold.woff2").family, "");
assert.equal(fontMime("Satoshi.WOFF2"), "font/woff2");
assert.equal(fontMime("Satoshi.woff"), null);

const file = (key: string, role: "display" | "text", weight: number): BrandAsset => ({ key, kind: "font", name: key, mime: "font/woff2", size: 1, addedAt: "", font: { role, weight } });
const kit = (fonts: [string, "display" | "text"][], assets: BrandAsset[]) => coerceBrandKit({ name: "Cue", website: "https://cue.com", fonts: fonts.map(([family, role]) => ({ family, role, weight: 500, source: "system" })), business: { assets } })!;

// Without files nothing changes.
const plain = kit([["Inter", "display"], ["Inter", "text"]], []);
assert.deepEqual(withFontFiles(plain), plain.fonts);

// A brand font called Inter does not take over the app's Inter; one family shares its files.
const shared = withFontFiles(kit([["Inter", "display"], ["Inter", "text"]], [file("brand/a/1.woff2", "display", 600)]));
assert.deepEqual(shared.map((font) => font.family), ["Inter uploaded", "Inter uploaded"]);
assert.deepEqual(uploadedFaces(shared), [{ family: "Inter uploaded", src: "/api/brand/assets/brand/a/1.woff2", weight: "100 900" }]);

// Two families keep their own files, and two weights keep their own weight.
const apart = withFontFiles(kit([["Tiempos", "display"], ["Satoshi", "text"]], [file("t.woff2", "text", 400), file("u.woff2", "text", 700), file("d.woff2", "display", 500)]));
assert.deepEqual(uploadedFaces(apart).map((face) => `${face.family} ${face.weight}`), ["Tiempos uploaded 100 900", "Satoshi uploaded text 400", "Satoshi uploaded text 700"]);

// Kits keep what was said about a file.
assert.deepEqual(kit([], [{ ...file("v.woff2", "text", 400), font: { role: "text", weight: 400, variable: true } }]).business.assets[0].font, { role: "text", weight: 400, variable: true });
console.log("font-files ok");
