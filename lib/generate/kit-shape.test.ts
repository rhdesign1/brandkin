import assert from "node:assert/strict";
import { assignButtons, assignColors, figmaFileKey, shapeFromRadius } from "./kit-shape";
import { coerceBrandKit } from "./types";

assert.equal(shapeFromRadius(999), "pill");
assert.equal(shapeFromRadius(8), "rounded");
assert.equal(shapeFromRadius(0), "square");
assert.equal(figmaFileKey("https://www.figma.com/design/abc123XYZ/Brand?node-id=1-2"), "abc123XYZ");
assert.equal(figmaFileKey("https://www.figma.com/file/qwerty12/Kit"), "qwerty12");
assert.equal(figmaFileKey("https://linear.app"), null);

const colors = assignColors({
  surfaces: [
    { bg: "#ffffff", text: "#111111", where: "body" },
    { bg: "#111111", text: "#ffffff", where: "section" },
  ],
  fills: [
    { fill: "#5e6ad2", text: "#ffffff", treatment: "fill" },
    { fill: null, text: "#111111", treatment: "outline" },
  ],
  link: "#5e6ad2",
});
assert.equal(colors.find((item) => item.usage === "page")?.surface, "light");
assert.equal(colors.find((item) => item.usage === "page")?.textOn, "#111111");
assert.equal(colors.find((item) => item.usage === "section")?.surface, "dark");
assert.equal(colors.find((item) => item.usage === "cta")?.hex, "#5e6ad2");
assert.ok(colors.some((item) => item.role === "highlight"));

// cuedesk.com, read before its styles settled: a white hero button with link-blue text must not become the accent.
const cue = assignColors({
  surfaces: [
    { bg: "#ffffff", text: "#ffffff", where: "body" },
    { bg: "#3a2be8", text: "#ffffff", where: "hero" },
  ],
  fills: [
    { fill: "#ffffff", text: "#0000ee", treatment: "fill", label: "Book a demo", top: 427 },
    { fill: "#4c3df5", text: "#ffffff", treatment: "fill", label: "Book a demo", top: 52, header: true },
    { fill: "#615fff", text: "#ffffff", treatment: "fill", label: "Explore Flows", top: 3004 },
  ],
  link: "#1b1b1b",
  links: [{ hex: "#1b1b1b", count: 3 }, { hex: "#4335e2", count: 6 }],
  palette: [{ hex: "#ffffff", count: 5000, uses: 200 }, { hex: "#3a2be8", count: 1000, uses: 2 }, { hex: "#0000ee", count: 50, uses: 40 }],
});
assert.equal(cue.find((item) => item.usage === "page")?.textOn, "#111111");
assert.equal(cue.find((item) => item.usage === "cta")?.hex, "#4c3df5");
assert.equal(cue.find((item) => item.usage === "secondary")?.hex, "#615fff");
assert.equal(cue.find((item) => item.usage === "link")?.hex, "#4335e2");
assert.ok(!cue.some((item) => item.role !== "background" && /^#(ffffff|0000ee|1b1b1b)$/.test(item.hex)));

// A monochrome site whose only hue lives in its design tokens, on a dark page over a white body.
const tokens = assignColors({
  surfaces: [{ bg: "#ffffff", text: "#282a30", where: "body" }, { bg: "#08090a", text: "#f7f8f8", where: "hero" }],
  fills: [{ fill: "#e5e5e6", text: "#08090a", treatment: "fill", label: "Sign up", top: 84, header: true }],
  link: "#8a8f98",
  palette: [{ hex: "#08090a", count: 4000, uses: 300 }, { hex: "#ffffff", count: 1500, uses: 20 }],
  tokens: [{ name: "--color-brand-bg", hex: "#5e6ad2" }, { name: "--color-accent", hex: "#7170ff" }, { name: "--color-link-primary", hex: "#828fff" }],
});
assert.equal(tokens.find((item) => item.usage === "page")?.hex, "#08090a");
assert.equal(tokens.find((item) => item.usage === "cta")?.hex, "#5e6ad2");
assert.equal(tokens.find((item) => item.usage === "secondary")?.hex, "#7170ff");
assert.equal(tokens.find((item) => item.usage === "link")?.hex, "#828fff");

const buttons = assignButtons([
  { fill: "#5e6ad2", text: "#ffffff", border: null, radius: 999, padding: "12px 20px", label: "Get started", treatment: "fill", hasIcon: true, casing: "as-typed" },
  { fill: null, text: "#111111", border: "#111111", radius: 8, padding: "12px 20px", label: "Log in", treatment: "outline", hasIcon: false, casing: "as-typed" },
]);
assert.equal(buttons[0]?.shape, "pill");
assert.equal(buttons[1]?.treatment, "outline");

const cueButtons = assignButtons([
  { fill: "#ffffff", text: "#0000ee", border: null, radius: 8, padding: "0px 20px", label: "Book a demo", treatment: "fill", hasIcon: false, casing: "as-typed", on: "#3a2be8" },
  { fill: null, text: "#ffffff", border: null, radius: 0, padding: "0px", label: "→ Find out more", treatment: "ghost", hasIcon: true, casing: "as-typed", on: "#000000" },
  { fill: "#4c3df5", text: "#ffffff", border: null, radius: 12, padding: "12px 16px", label: "Book a demo", treatment: "fill", hasIcon: false, casing: "as-typed", on: "#ffffff" },
  { fill: null, text: "#171717", border: null, radius: 10, padding: "12px 16px", label: "Sign in", treatment: "ghost", hasIcon: false, casing: "as-typed", on: "#ffffff" },
]);
assert.equal(cueButtons[0]?.fill, "#4c3df5");
assert.equal(cueButtons[1]?.text, "#171717");

const chipBeforeCta = assignButtons([
  { fill: "#111111", text: "#ffffff", border: null, radius: 0, padding: "0px 16px", label: "Log in", treatment: "fill", hasIcon: false, casing: "as-typed" },
  { fill: "#5e6ad2", text: "#ffffff", border: null, radius: 999, padding: "10px 16px", label: "Get started", treatment: "fill", hasIcon: true, casing: "as-typed" },
]);
assert.equal(chipBeforeCta[0]?.radiusPx, 999);
assert.equal(chipBeforeCta[0]?.shape, "pill");
assert.equal(chipBeforeCta[1]?.radiusPx, 0);

const linearSkip = assignButtons([
  { fill: "#5e6ad2", text: "#ffffff", border: null, radius: 0, padding: "0px", label: "Skip to content", treatment: "fill", hasIcon: true, casing: "as-typed" },
  { fill: null, text: "#111111", border: null, radius: 9999, padding: "8px 12px", label: "Product", treatment: "ghost", hasIcon: false, casing: "as-typed" },
  { fill: "#e5e5e6", text: "#111111", border: null, radius: 9999, padding: "8px 14px", label: "Sign up", treatment: "fill", hasIcon: false, casing: "as-typed" },
]);
assert.equal(linearSkip[0]?.fill, "#e5e5e6");
assert.equal(linearSkip[0]?.shape, "pill");
assert.equal(linearSkip[0]?.radiusPx, 9999);
assert.equal(linearSkip[1]?.treatment, "ghost");

const legacy = coerceBrandKit({
  name: "Acme",
  website: "https://acme.com",
  colors: ["#111111", "#5e6ad2"],
  fonts: ["Inter"],
  logoUrl: "https://acme.com/logo.svg",
});
assert.equal(legacy?.name, "Acme");
assert.equal(legacy?.colors[0]?.role, "background");
assert.equal(legacy?.colors[1]?.hex, "#5e6ad2");
assert.equal(legacy?.fonts[0]?.role, "display");
assert.deepEqual(legacy?.buttons, []);
assert.equal(legacy?.logo.primary, "https://acme.com/logo.svg");
assert.deepEqual(legacy?.visual.references, []);
assert.equal(coerceBrandKit({ website: "https://acme.com" }), null);
assert.equal(coerceBrandKit(null), null);

console.log("kit shape ok");
