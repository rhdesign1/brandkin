import assert from "node:assert/strict";
import { alike, largerOf, sameFile, shortlist, unfit, type Found } from "./shortlist";

const found = (more: Partial<Found> = {}): Found => ({ url: "https://acme.com/img/dashboard.png", alt: "", width: 1600, height: 1000, shownWidth: 800, shownHeight: 500, top: 900, page: 0, chrome: false, from: "img", ...more });

// A product screen of a good size is worth a look.
assert.equal(unfit(found()), null);
// Icons, logos, badges and tracking pixels are not, whatever their size.
for (const url of ["https://acme.com/favicon-512.png", "https://acme.com/img/icons/check.png", "https://cdn.acme.com/logos/ramp.png", "https://acme.com/app-store-badge.png", "https://acme.com/a.svg", "https://acme.com/hero.gif"]) assert.ok(unfit(found({ url })), url);
assert.ok(unfit(found({ alt: "Customer avatar" })));
// Too small, too thin, or part of the menu.
assert.equal(unfit(found({ width: 380, height: 900 })), "too small");
assert.equal(unfit(found({ width: 2400, height: 500 })), "too long and thin");
assert.equal(unfit(found({ chrome: true })), "part of the menu or the footer");
// A large file shown as a small card is a thumbnail of a post, not a visual of the brand.
assert.equal(unfit(found({ shownWidth: 96, shownHeight: 96 })), "shown as a thumbnail");
// A background or a video's still has no size of its own on the page: what it is shown at counts.
assert.equal(unfit(found({ from: "background", width: 0, height: 0, shownWidth: 1280, shownHeight: 640 })), null);
assert.equal(unfit(found({ from: "background", width: 0, height: 0, shownWidth: 280, shownHeight: 200 })), "too small");

// A file served small is judged by how large the page shows it when the site keeps a larger one, and is fetched from there.
assert.equal(unfit(found({ url: "https://acme.com/_next/image?url=https%3A%2F%2Fcdn.acme.com%2Fa%2Foriginal.webp&w=256&q=75", width: 230, height: 585, shownWidth: 204, shownHeight: 518 })), null);
assert.equal(unfit(found({ url: "https://acme.com/row/ramp.webp", width: 286, height: 94, shownWidth: 85, shownHeight: 28 })), "too small");
assert.deepEqual(largerOf("https://acme.com/_next/image?url=https%3A%2F%2Fcdn.acme.com%2Fa%2Foriginal.webp&w=256&q=75"), ["https://cdn.acme.com/a/original.webp", "https://acme.com/_next/image?url=https%3A%2F%2Fcdn.acme.com%2Fa%2Foriginal.webp&w=1920&q=75"]);
assert.deepEqual(largerOf("https://cdn.prod.website-files.com/abc/hero-p-500.avif"), ["https://cdn.prod.website-files.com/abc/hero.avif"]);
assert.deepEqual(largerOf("https://images.acme.com/ring.jpg?w=400&h=300"), ["https://images.acme.com/ring.jpg?w=2000"]);
assert.deepEqual(largerOf("https://acme.com/img/dashboard.png"), []);
// A part of the page photographed as it stood was chosen in the page.
assert.equal(unfit(found({ url: "capture:0:1", from: "capture", shownWidth: 507, shownHeight: 323 })), null);

// One picture is one picture at every size its site serves it in.
assert.equal(sameFile("https://cdn.prod.website-files.com/abc/hero-p-800.png"), sameFile("https://cdn.prod.website-files.com/abc/hero.png"));
assert.equal(sameFile("https://acme.com/_next/image?url=%2Fimg%2Fboard.png&w=1920&q=75"), "acme.com/img/board.png");
assert.equal(sameFile("https://acme.com/wp/board-1024x768.jpg"), sameFile("https://acme.com/wp/board.jpg"));
assert.notEqual(sameFile("https://acme.com/a.png"), sameFile("https://acme.com/b.png"));

{
  const list = shortlist([
    found({ url: "https://acme.com/hero-p-800.png", width: 800, height: 500, top: 100 }),
    found({ url: "https://acme.com/hero.png", width: 2400, height: 1500, top: 2000, shownWidth: 400, shownHeight: 250 }),
    found({ url: "https://acme.com/feature.png", width: 1200, height: 900, page: 2 }),
    found({ url: "https://acme.com/icons/x.png" }),
    found({ url: "https://acme.com/tiny.png", width: 200, height: 200 }),
  ]);
  // The largest file of the hero is kept once, with the place of its most prominent showing, ahead of a picture from a later page.
  assert.deepEqual(list.map((item) => [item.url, item.top, item.shownWidth]), [["https://acme.com/hero.png", 100, 800], ["https://acme.com/feature.png", 900, 800]]);
  assert.equal(shortlist(Array.from({ length: 60 }, (_, at) => found({ url: `https://acme.com/p${at}.png` }))).length, 28);
}

// The same shot saved twice differs in a few fields at most; another picture in many.
assert.equal(alike("1".repeat(64), `${"1".repeat(60)}0000`), true);
assert.equal(alike("1".repeat(64), `${"1".repeat(40)}${"0".repeat(24)}`), false);
assert.equal(alike("", ""), false);

console.log("shortlist ok");
