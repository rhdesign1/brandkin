import assert from "node:assert/strict";
import { drawing, familyName, fontNames, linear, paint, plainDrawing } from "@/lib/render/svg";
import type { Piece } from "@/lib/render/trace";

assert.deepEqual(paint("rgb(196, 75, 40)"), { color: "#c44b28", opacity: 1 });
assert.deepEqual(paint("rgba(0, 0, 0, 0.25)"), { color: "#000000", opacity: 0.25 });
assert.deepEqual(paint("color(srgb 1 0.5 0 / 0.5)"), { color: "#ff8000", opacity: 0.5 });

// Fonts by the names a design tool finds them under.
assert.equal(familyName('"Inter Display", "Inter", sans-serif'), "Inter");
assert.equal(familyName('"Satoshi uploaded text", "Inter"'), "Satoshi");
assert.equal(fontNames('"DM Sans", "Inter"', 600), "DMSans-SemiBold, DM Sans");
assert.equal(fontNames('"DM Sans", "Inter"', 700), "DM Sans");
assert.equal(fontNames('"DM Sans", "Inter"', 400), "DM Sans");

const box = { x: 0, y: 0, w: 100, h: 200 };
const down = linear("linear-gradient(rgb(255, 0, 0), rgba(0, 0, 255, 0.5))", box, "g")!;
assert.match(down, /x1="50" y1="0" x2="50" y2="200"/);
assert.match(down, /offset="0" stop-color="#ff0000"\/>.*offset="1" stop-color="#0000ff" stop-opacity="0.5"/);
assert.match(linear("linear-gradient(90deg, rgb(1, 1, 1) 0%, rgb(2, 2, 2), rgb(3, 3, 3) 80%)", box, "g")!, /offset="0.4"/);
assert.equal(linear("radial-gradient(rgb(1, 1, 1), rgb(2, 2, 2))", box, "g"), null);

// A simple drawn logo goes in as shapes, with ids of its own; one that could run or load something never does.
const logo = plainDrawing('<svg viewBox="0 0 24 12" fill="#123456"><defs><linearGradient id="a"><stop/></linearGradient></defs><path d="M0 0h2" fill="url(#a)"/></svg>')!;
assert.deepEqual(logo.view, { x: 0, y: 0, w: 24, h: 12 });
assert.match(logo.markup, /^<g fill="#123456">.*id="(logo\d+-a)".*url\(#\1\)/);
assert.match(plainDrawing('<svg width="10" height="10"><path d="M0 0"/></svg>')!.markup, /^<g fill="#000000">/);
for (const bad of ['<svg viewBox="0 0 1 1"><script>x</script></svg>', '<svg viewBox="0 0 1 1"><path onclick="x"/></svg>', '<svg viewBox="0 0 1 1"><image href="https://a.test/x.png"/></svg>', '<svg viewBox="0 0 1 1"><text>Hi</text></svg>', '<svg viewBox="0 0 1 1"><path fill="currentColor"/></svg>', '<svg viewBox="0 0 1 1"><style>*{}</style></svg>', "<svg><path/></svg>"]) assert.equal(plainDrawing(bad), null, bad);

const pieces: Piece[] = [
  { kind: "box", name: "background", ...box, radii: [0, 0, 0, 0], fill: "rgb(255, 255, 255)", gradients: [], border: null, shadows: [], turn: 0 },
  { kind: "box", name: "cta ground", x: 10, y: 10, w: 40, h: 20, radii: [10, 10, 0, 10], fill: "rgb(0, 0, 0)", gradients: [], border: { width: 2, color: "rgb(9, 9, 9)" }, shadows: [{ x: 0, y: 4, blur: 8, spread: 0, color: "rgba(0, 0, 0, 0.2)" }], turn: 0 },
  { kind: "text", name: "headline", family: '"Inter"', weight: 600, size: 50, spacing: -0.9, color: "rgb(1, 2, 3)", lines: [{ text: "Support & <sales>", x: 5, y: 60, w: 80 }, { text: "in one list", x: 5, y: 110, w: 60 }] },
  { kind: "image", name: "Logo", src: "data:image/png;base64,AA==", x: 0, y: 0, w: 10, h: 10, clips: [{ x: 0, y: 0, w: 8, h: 8, radii: [4, 4, 4, 4] }] },
  { kind: "shot", name: "Grid", id: "1", whole: false, x: 0, y: 0, w: 10, h: 10 },
];
const svg = drawing(pieces, { width: 100, height: 200 }, {}, 'A "title"');
assert.match(svg, /<text id="Headline"[^>]*font-family="Inter-SemiBold, Inter" font-size="50" font-weight="600" letter-spacing="-0.018em"><tspan x="5" y="60">Support &amp; &lt;sales&gt;<\/tspan><tspan x="5" y="110">in one list<\/tspan><\/text>/);
assert.match(svg, /id="Button shape"/);
assert.match(svg, /A10 10 0 0 1/);
assert.match(svg, /<filter id="d1"/);
assert.match(svg, /<g clip-path="url\(#d2\)"><image id="Logo"/);
// A part that could not be photographed is left out, not left broken.
assert.equal((svg.match(/<image /g) ?? []).length, 1);
console.log("svg ok");
