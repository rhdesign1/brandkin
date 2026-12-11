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

const buttons = assignButtons([
  { fill: "#5e6ad2", text: "#ffffff", border: null, radius: 999, padding: "12px 20px", label: "Get started", treatment: "fill", hasIcon: true, casing: "as-typed" },
  { fill: null, text: "#111111", border: "#111111", radius: 8, padding: "12px 20px", label: "Log in", treatment: "outline", hasIcon: false, casing: "as-typed" },
]);
assert.equal(buttons[0]?.shape, "pill");
assert.equal(buttons[1]?.treatment, "outline");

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
