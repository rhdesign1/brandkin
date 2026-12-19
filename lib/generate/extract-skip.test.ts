import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assignButtons } from "./kit-shape";

const src = readFileSync(new URL("./extract.ts", import.meta.url), "utf8");
const marker = "page.evaluate(new Function(`";
const start = src.indexOf(marker) + marker.length;
const end = src.indexOf("`) as () => PageFacts)");
const generated = Function("return `" + src.slice(start, end) + "`;")() as string;
const line = generated.split("\n").find((item) => item.includes("skip to"));
assert.ok(line, "the crawl keeps a skip-link filter");
const snippet = line!.slice(line!.indexOf("/^skip"), line!.indexOf(".test"));
const skipLink = Function("return " + snippet)() as RegExp;
assert.equal(skipLink.test("Skip to content"), true);
assert.equal(skipLink.test("Skip to content →"), true);
assert.equal(skipLink.test("Sign up"), false);

const primary = assignButtons([
  { fill: "#5e6ad2", text: "#ffffff", border: null, radius: 0, padding: "0px", label: "Skip to content", treatment: "fill", hasIcon: true, casing: "as-typed" },
  { fill: "#e5e5e6", text: "#111111", border: null, radius: 9999, padding: "8px 14px", label: "Sign up", treatment: "fill", hasIcon: false, casing: "as-typed" },
]);
assert.equal(primary[0]?.fill, "#e5e5e6");
assert.equal(primary[0]?.shape, "pill");

console.log("extract skip ok");
