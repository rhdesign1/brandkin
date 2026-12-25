import assert from "node:assert/strict";
import { productPages } from "./scan";
import { readAnswer } from "./classify";

const row = (n: number, more: Record<string, unknown> = {}) => ({ n, kind: "product_ui", title: "Day board with jobs", feature: "scheduling", tone: "dark", bakedText: false, left: 100, top: 200, right: 700, bottom: 800, quality: 8, ...more });

{
  const [first, second, third, fourth] = readAnswer({ pictures: [row(1), row(2, { kind: "junk", quality: 2, left: 0, top: 0, right: 1000, bottom: 1000 }), row(4, { kind: "poster" }), row(9)] }, 4);
  // The part worth showing alone comes as shares of the picture.
  assert.deepEqual(first, { kind: "product_ui", title: "Day board with jobs", feature: "scheduling", tone: "dark", bakedText: false, focus: { x: 0.1, y: 0.2, w: 0.6, h: 0.6 }, quality: 8 });
  // A focus that is the whole picture is none.
  assert.deepEqual([second?.kind, second?.focus], ["junk", null]);
  // A picture the model skipped, a kind it made up and a number past the last picture have no reading.
  assert.deepEqual([third, fourth], [null, null]);
  assert.deepEqual(readAnswer(null, 2), [null, null]);
  assert.equal(readAnswer({ pictures: [row(1, { quality: 14 })] }, 1)[0]?.quality, 10);
}

// The pages a company shows its product on: the ones named for it, nearest the top of the site first; then its shop; then what
// else its menu leads to. Never its blog, its help, its prices or its login.
assert.deepEqual(
  productPages("https://acme.com/", ["https://acme.com/blog/product-news", "https://acme.com/features/reports/export", "https://acme.com/features", "https://acme.com/product#top", "https://other.com/product", "https://acme.com/login", "https://acme.com/pricing", "https://acme.com/product"]),
  ["https://acme.com/features", "https://acme.com/product", "https://acme.com/features/reports/export"],
);
assert.deepEqual(
  productPages("https://www.acme.com/", ["https://www.acme.com/press", "https://www.acme.com/a-day-with-ring", "https://shop.acme.com/", "https://shop.acme.com/cart", "https://support.acme.com/", "https://www.acme.com/building-ring", "https://www.acme.com/contact-us", "https://x.com/acme", "https://www.acme.com/#"]),
  ["https://shop.acme.com", "https://www.acme.com/a-day-with-ring", "https://www.acme.com/building-ring"],
);

console.log("visuals ok");
