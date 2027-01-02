import assert from "node:assert/strict";
import { apart, groundOf, houseFrom, houseGrounds, houseLine, houseOf, houseSummary, houseWords, readSeen, toneOf } from "./house";
import { planAds, withOwnPictures, type RunPlan } from "./run";
import { palette } from "./templates";
import { asHouse, coerceBrandKit, formatById, type BrandAsset, type HouseStyle } from "./types";

process.env.MADE_PICTURES = "";

// An ad shrunk to a small square, three bytes a pixel.
const SIZE = 48;
const square = (paint: (x: number, y: number) => [number, number, number]) => {
  const pixels = new Uint8Array(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) pixels.set(paint(x, y), (y * SIZE + x) * 3);
  return pixels;
};
const inside = (x: number, y: number) => x > 10 && x < 38 && y > 10 && y < 38;

// What an ad stands on is read off its edge, whatever is in the middle.
assert.deepEqual(groundOf(square((x, y) => (inside(x, y) ? [20, 60, 200] : [255, 255, 255])), SIZE), { ground: "page", colour: "#ffffff" });
assert.deepEqual(groundOf(square((x, y) => (inside(x, y) ? [250, 250, 250] : [17, 18, 22])), SIZE), { ground: "dark", colour: "#111216" });
assert.deepEqual(groundOf(square(() => [51, 85, 255]), SIZE), { ground: "full", colour: "#3355ff" });
// A gradient is a ground of its kind without a colour to trust; an edge of many colours is a photo.
assert.deepEqual(groundOf(square((x) => [70 + x, 60 + x, 230]), SIZE), { ground: "full", colour: null });
assert.deepEqual(groundOf(square((x, y) => [(x * 53 + y * 17) % 256, (x * 11 + y * 91) % 256, (x * 7 + y * 29) % 256]), SIZE), { ground: "photo", colour: null });

// The colour most ads of one ground share, when at least two of them and at least half agree.
assert.equal(toneOf(["#ff6600", "#fd6803", "#ff6402", "#101010"]), "#fe6602");
assert.equal(toneOf(["#ff6600"]), null);
assert.equal(toneOf(["#ff6600", "#fd6803", "#00aa55", "#3355ff", "#101010"]), null);
assert.ok(apart("#ff6600", "#fd6803") < 30 && apart("#ff6600", "#3355ff") > 100);

// The model's look is read strictly, and notes that repeat something an ad says are dropped.
const seen = readSeen({ ads: [{ n: 1, align: "left", upper: true, grid: true, picture: "product-ui", density: "low" }, { n: 2, align: "left", upper: true, grid: true, picture: "product-ui", density: "medium" }, { n: 3, align: "center", upper: false, picture: "banana", density: "low" }], notes: "  Dark grounds with one bright accent, product\nscreens tilted on glass cards. " });
assert.deepEqual(seen.ads[2], { align: "center", upper: false, grid: false, picture: null, density: "low" });
assert.equal(seen.notes, "Dark grounds with one bright accent, product screens tilted on glass cards.");
assert.equal(readSeen({ ads: [], notes: "Says 40% faster on a dark ground" }).notes, "");
assert.equal(readSeen({ ads: [], notes: "Headline “Close the books” on blue" }).notes, "");
assert.deepEqual(readSeen(null), { ads: [], notes: "" });

const edges = [
  { ground: "dark" as const, colour: "#0b1f4d" }, { ground: "dark" as const, colour: "#0c204f" }, { ground: "dark" as const, colour: "#0a1e4b" }, { ground: "dark" as const, colour: null },
  { ground: "page" as const, colour: "#ffffff" }, { ground: "full" as const, colour: "#ff6600" },
];
const house = houseFrom(edges, seen, "abc", "2026-12-27T10:00:00.000Z")!;
assert.deepEqual(house, {
  grounds: ["dark", "dark", "dark", "dark", "page", "full"],
  // One white ad and one orange ad are no rule; three navy ones are.
  tones: { dark: "#0b1f4d" },
  align: "left", upper: true, grid: true, picture: "product-ui", density: "low",
  notes: "Dark grounds with one bright accent, product screens tilted on glass cards.",
  signature: "abc", readAt: "2026-12-27T10:00:00.000Z",
});
assert.equal(houseFrom([], seen, "abc", ""), null);
// Without the model's look the grounds still count.
assert.deepEqual([houseFrom(edges, null, "abc:open", "")!.align, houseFrom(edges, null, "abc:open", "")!.picture, houseFrom(edges, null, "abc:open", "")!.notes], [null, null, ""]);
// A stored style comes back in the same shape; one without an ad is none.
assert.deepEqual(asHouse(JSON.parse(JSON.stringify(house))), house);
assert.equal(asHouse({ grounds: [], notes: "x" }), null);
assert.deepEqual(asHouse({ grounds: ["dark", "banana"], tones: { dark: "navy", full: "#FF6600" }, align: "right", picture: "none" })?.tones, { full: "#ff6600" });

// A new set stands on what the brand's ads stand on, in the same shares, without two alike side by side where it can be helped.
assert.deepEqual(houseGrounds(house, 4), ["dark", "page", "dark", "dark"]);
assert.deepEqual(houseGrounds(house, 6), ["dark", "page", "dark", "full", "dark", "dark"]);
assert.deepEqual(houseGrounds({ ...house, grounds: ["page", "page"] }, 3), ["page", "page", "page"]);
// Where its own ad is a photo edge to edge, the layout decides.
assert.deepEqual(houseGrounds({ ...house, grounds: ["photo", "photo", "page", "page"] }, 4), ["page", null, "page", null]);
assert.deepEqual(houseGrounds(house, 0), []);

assert.equal(houseSummary(house), "6 ads: 4 dark, 1 light, 1 colour · product screens · capitals · few words");
assert.equal(houseSummary({ ...house, grounds: ["page"], picture: null, upper: false, density: null }), "1 ad: all light");
assert.equal(houseLine(house), "The brand's own ads have a look the new ones keep. Dark grounds with one bright accent, product screens tilted on glass cards. They mostly show product screens.");
assert.match(houseWords(house) ?? "", /few words/);
assert.equal(houseWords({ ...house, density: "medium" }), null);

// On the brand: the style counts unless the person turned it off.
const asset = (more: Partial<BrandAsset>): BrandAsset => ({ key: "brand/u/screenshot-1.webp", kind: "screenshot", name: "Editor", mime: "image/webp", size: 1, addedAt: "2026-12-25T00:00:00.000Z", label: "Email editor", width: 900, height: 700, ...more });
const colors = [{ hex: "#ffffff", role: "background", surface: "light", textOn: "#111111" }, { hex: "#2f6bff", role: "accent", usage: "cta" }];
const kit = (style: HouseStyle | null | undefined, more: Record<string, unknown> = {}, assets: BrandAsset[] = []) => coerceBrandKit({ name: "Cue", website: "https://cuedesk.com", colors, business: { assets, ...more }, ...(style === undefined ? {} : { house: style }) })!;
assert.equal(houseOf(kit(house))?.signature, "abc");
assert.equal(houseOf(kit(house, { houseOff: true })), null);
assert.equal(houseOf(kit(undefined)), null);
assert.equal(kit(undefined).house, undefined);
assert.equal(kit(null).house, null);

// New ads stand on the colour the brand's own ads agree on, where it is not the site's own.
const toned = { ...house, tones: { dark: "#0b1f4d", full: "#ff6600", page: "#f6efe4" } };
assert.deepEqual(palette(kit(toned), "full"), { bg: "#ffffff", fg: "#111111", accent: "#2f6bff", groundBase: "#ff6600", groundText: "#111111" });
assert.deepEqual(palette(kit(toned), "dark"), { bg: "#0b1f4d", fg: "#ffffff", accent: "#2f6bff" });
assert.deepEqual(palette(kit(toned), "page"), { bg: "#f6efe4", fg: "#111111", accent: "#2f6bff" });
// A colour within a shade of the site's changes nothing; neither does a style that is turned off.
assert.deepEqual(palette(kit({ ...house, tones: { full: "#316dfd", page: "#fdfdfd" } }), "full"), palette(kit(undefined), "full"));
assert.deepEqual(palette(kit({ ...house, tones: { full: "#316dfd", page: "#fdfdfd" } }), "page"), palette(kit(undefined), "page"));
assert.deepEqual(palette(kit(toned, { houseOff: true }), "full"), palette(kit(undefined), "full"));
// A button in the ground's own colour would vanish on it.
assert.equal(palette(kit({ ...house, tones: { page: "#2a66f5" } }), "page").accent, "#ffffff");

// A set planned for the brand: grounds, alignment and capitals from its own ads; the layouts stay.
const plan = (more: Partial<RunPlan>): RunPlan => ({ brief: "Ads for support teams", kit: null, formats: [formatById("meta-1-1")], references: [], ...more });
const plain = planAds(plan({ archetypeNo: 11, kit: kit(undefined) }));
const styled = planAds(plan({ archetypeNo: 11, kit: kit(house) }));
assert.deepEqual(styled.map((item) => item.layout), plain.map((item) => item.layout));
assert.deepEqual(styled.map((item) => item.params.ground), ["dark", "page", "dark", "dark"]);
assert.deepEqual(styled.map((item) => [item.params.align, item.params.upper, item.params.decoration]), [["left", true, "grid"], ["left", true, "grid"], ["left", true, "grid"], ["left", true, "grid"]]);
assert.deepEqual(plain.map((item) => item.params.upper), [false, false, false, false]);
assert.deepEqual(planAds(plan({ archetypeNo: 11, kit: kit(house, { houseOff: true }) })).map((item) => item.params), plain.map((item) => item.params));

// What its own ads show decides which of the brand's pictures the type-only ads take.
const photo = asset({ key: "brand/u/photo-1.webp", kind: "photo", label: "Headset on a desk", width: 1600, height: 1000 });
const layouts = (picture: HouseStyle["picture"]) => planAds(plan({ archetypeNo: 11, kit: kit({ ...house, picture }, {}, [asset({}), photo]) })).map((item) => item.layout);
assert.deepEqual(layouts("mixed"), ["ui_crop", "split", "headline", "poster"]);
assert.deepEqual(layouts("product-ui"), ["ui_crop", "ui_crop", "headline", "poster"]);
assert.deepEqual(layouts("photography"), ["split", "split", "headline", "poster"]);
// A brand whose own ads are type alone keeps them so.
assert.deepEqual(layouts("none"), ["headline", "poster", "headline", "poster"]);
assert.equal(withOwnPictures([], { screens: [], pictures: [] } as never).length, 0);

console.log("house ok");
