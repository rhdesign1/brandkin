import assert from "node:assert/strict";
import { isPositiveBenchmark, POSITIVE_BENCHMARKS } from "./benchmarks";

for (const name of POSITIVE_BENCHMARKS) {
  assert.equal(isPositiveBenchmark(name), true);
  assert.equal(isPositiveBenchmark(name.toUpperCase()), true);
  assert.equal(isPositiveBenchmark(` ${name} `), true);
}

assert.equal(isPositiveBenchmark("Hubspot"), true);
assert.equal(isPositiveBenchmark("uipath"), true);
assert.equal(isPositiveBenchmark("EBANX"), true);
assert.equal(isPositiveBenchmark("Numericable"), false);
assert.equal(isPositiveBenchmark("Not Mews"), false);
assert.equal(isPositiveBenchmark(""), false);
assert.equal(POSITIVE_BENCHMARKS.length, 16);

console.log("benchmarks ok");
