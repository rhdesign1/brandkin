import assert from "node:assert/strict";
import { needsLook, withLook, type SiteLook } from "./look";
import { asPaint, brandGradients, madeUpColors, readGradient, readPaint, safeGradient, type RawPaint } from "./paint";
import { archetypeHtml, drawnColors, palette } from "./templates";
import { coerceBrandKit, formatById, type BrandKit } from "./types";

const zone = (base: string, image: string | null, y: number, height: number, width = 1280): RawPaint => ({ image, base, width, height, seen: { x: 0, y, w: Math.min(1280, width), h: height }, kind: "zone" });
const button = (base: string, image: string | null, y: number): RawPaint => ({ image, base, width: 130, height: 40, seen: { x: 40, y, w: 130, h: 40 }, kind: "button" });

// cuedesk.com: a violet hero with a glow, a 1 px grid over it, glass buttons, gradient buttons further down.
const HERO = "linear-gradient(rgba(31, 15, 140, 0.55) 0%, rgba(31, 15, 140, 0) 72.571%, rgba(20, 8, 102, 0.7) 145.14%), radial-gradient(888.89px 713.89px at 50% 214px, rgba(143, 128, 255, 0.9) 0%, rgba(143, 128, 255, 0) 100%)";
const GRID = "linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, rgba(0, 0, 0, 0) 1px), linear-gradient(0deg, rgba(255, 255, 255, 0.05) 1px, rgba(0, 0, 0, 0) 1px)";
const FILM = "linear-gradient(rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0.2) 50%, rgba(255, 255, 255, 0.2) 100%)";
const BUTTON = "linear-gradient(rgb(132, 130, 255) 0%, rgb(97, 95, 255) 50%, rgb(68, 64, 222) 100%)";
const cue = readPaint([
  zone("#ffffff", null, 0, 10000),
  zone("#3a2be8", null, 40, 1100),
  zone("#3a2be8", HERO, 40, 1100),
  zone("#3a2be8", GRID, 40, 1100),
  button("#3a2be8", FILM, 430),
  button("#615fff", BUTTON, 3000),
  button("#615fff", BUTTON, 3600),
]);
assert.equal(cue.style, "gradient");
assert.equal(cue.gradients[0].base, "#3a2be8");
assert.equal(cue.gradients[0].text, "#ffffff");
// Sizes in px become shares of the area, so the glow keeps its place in an ad of any size.
assert.match(cue.gradients[0].css, /radial-gradient\(69\.4% 64\.9% at 50% 19\.5%, /);
assert.ok(!cue.gradients.some((item) => /px/.test(item.css)));
assert.equal(readGradient(zone("#3a2be8", GRID, 0, 1100)), null);
assert.equal(readGradient(button("#3a2be8", FILM, 0)), null);

// A solid brand with one gradient button stays solid, and a black fade over a photo is no brand gradient.
const solid = readPaint([zone("#ffffff", null, 0, 5000), zone("#e4f222", null, 800, 600), zone("#212121", "linear-gradient(rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.7) 100%)", 1600, 700), button("#615fff", BUTTON, 90)]);
assert.equal(solid.style, "solid");
assert.equal(readPaint([zone("#ffffff", null, 0, 5000)]).style, "solid");

// A bright corner does not turn the text dark.
assert.equal(readGradient(zone("#ffffff", "linear-gradient(157deg, rgb(56, 38, 235) 4.5%, rgb(75, 59, 255) 45%, rgb(246, 244, 254) 100%)", 0, 500))?.text, "#ffffff");

// Only gradients get into a style: nothing that loads or closes anything.
assert.equal(safeGradient("linear-gradient(red, url(https://x.y/z))"), null);
assert.equal(safeGradient('linear-gradient(red, blue);background:url("x")'), null);
assert.equal(safeGradient("linear-gradient(#fff, #000)}</style><script>"), null);
assert.ok(safeGradient("linear-gradient(90deg, #fff 0%, rgba(0, 0, 0, .5) 100%), radial-gradient(50% 50% at 10% 10%, #123456, transparent)"));
assert.deepEqual(asPaint({ style: "gradient", gradients: [{ css: "url(x)", base: "#ffffff", colors: [], text: "#111111" }] }), { style: "solid", gradients: [] });
assert.equal(asPaint(null), undefined);

const color = (hex: string, role: "background" | "accent", usage: string, surface: "light" | "dark" | null = null, textOn: string | null = null) => ({ hex, role, usage, surface, textOn });
const kitOf = (patch: object) => coerceBrandKit({ name: "Cue", website: "https://www.cuedesk.com/", ...patch }) as BrandKit;
const colors = [color("#ffffff", "background", "page", "light", "#1b1b1b"), color("#3321cc", "background", "section", "dark", "#ffffff"), color("#4c3df5", "accent", "cta")];
const cueKit = kitOf({ colors, paint: cue });

// The gradient goes on the ads set on a full color; the others keep the light page.
assert.equal(palette(cueKit, 3, "type").ground, cue.gradients[0].css);
assert.ok(palette(cueKit, 1, "stat").ground);
assert.equal(palette(cueKit, 1, "quote").bg, "#ffffff");
// A brand in solid colors gets no gradient anywhere, and its dark surface for the figure.
const solidKit = kitOf({ colors, paint: { style: "solid", gradients: cue.gradients } });
assert.equal(palette(solidKit, 0, "type").ground, undefined);
assert.equal(palette(solidKit, 0, "stat").bg, "#3321cc");
// The person moved the brand to green: the violet gradient of the old site is out.
assert.deepEqual(brandGradients({ colors: [color("#ffffff", "background", "page", "light"), color("#12a150", "accent", "cta")] as BrandKit["colors"], paint: cue }), []);
// The grey of body copy is too weak for a headline.
assert.equal(palette(kitOf({ colors: [color("#08090a", "background", "page", "dark", "#8a8f98"), color("#5e6ad2", "accent", "cta")] }), 0, "quote").fg, "#ffffff");

// Colors Adkin made up never count as the brand's.
const invented = [color("#f4efe6", "background", "page", "light"), color("#1c2430", "accent", "cta")];
assert.ok(madeUpColors(invented as BrandKit["colors"]));
assert.ok(!madeUpColors([]));
const old = { bg: "#f4efe6", fg: "#1c2430", accent: "#1c2430" };
assert.equal(drawnColors(old, cueKit, "quote").bg, "#ffffff");
assert.equal(drawnColors(old, kitOf({ colors: invented }), "quote").bg, "#f4efe6");
assert.deepEqual(drawnColors({ bg: "#ffffff", fg: "#111111", accent: "#4c3df5" }, cueKit, "type"), { bg: "#ffffff", fg: "#111111", accent: "#4c3df5" });

// A look at the site replaces made-up colors, keeps chosen ones and gives the kit's own logo its versions.
const look: SiteLook = { colors: colors as BrandKit["colors"], buttons: [], logo: { primary: "https://x.y/logo.png", light: "data:light", dark: null, icon: null, madeFrom: "https://x.y/logo.png" }, paint: cue };
const stale = kitOf({ colors: invented, logo: { primary: "https://x.y/logo.png", icon: "https://x.y/icon.png" } });
assert.ok(needsLook(stale));
const seen = withLook(stale, look);
assert.ok(!needsLook(seen));
assert.equal(seen.colors[2].hex, "#4c3df5");
assert.equal(seen.logo.light, "data:light");
assert.equal(seen.logo.icon, "https://x.y/icon.png");
const chosen = withLook(kitOf({ colors: [color("#12a150", "accent", "cta")], logo: { primary: "https://x.y/own.png" } }), look);
assert.equal(chosen.colors[0].hex, "#12a150");
assert.equal(chosen.logo.primary, "https://x.y/own.png");
assert.equal(chosen.logo.light, null);
assert.equal(coerceBrandKit(JSON.parse(JSON.stringify(seen)))?.paint?.gradients.length, cue.gradients.length);

const html = archetypeHtml({ archetypeNo: 7, layout: "type", copy: { headline: "H", body: "B", cta: "C" }, format: formatById("meta-1-1"), colors: palette(seen, 0, "type"), imageUrl: null, kit: seen });
assert.ok(html.includes(cue.gradients[0].css) && html.includes("data:light"));
console.log("paint ok");
