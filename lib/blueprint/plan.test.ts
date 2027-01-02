import assert from "node:assert/strict";
import { claudeAnswer, claudeCost, claudeParams } from "@/lib/claude";
import type { Ad } from "@/lib/types";
import { readable, readingTokens, sampleAds, toRead } from "./plan";

const ad = (id: string, archetypeNo: number, more: Partial<Ad> = {}) => ({ id, archetypeNo, company: "X", reviewStatus: "auto_tagged", format: "single image", storageKey: `${id}.jpg`, mediaAvailable: true, ...more }) as Ad;

const ads = [ad("a", 1), ad("b", 1, { reviewStatus: "rejected" }), ad("c", 2, { format: "video" }), ad("d", 2, { storageKey: null }), ad("e", 3), ad("f", 3)];
assert.deepEqual(readable(ads).map((item) => item.id), ["a", "e", "f"]);
const known = new Map([["a", { status: "extracted" as const, attempts: 1 }], ["e", { status: "failed" as const, attempts: 1 }], ["f", { status: "failed" as const, attempts: 2 }]]);
assert.deepEqual(toRead(ads, known, new Set()).map((item) => item.id), ["e"], "read ones are skipped, a failure is tried once more");
assert.deepEqual(toRead(ads, known, new Set(["e"])), [], "an ad in a running batch is not sent twice");

const many = Array.from({ length: 13 }, (_, type) => Array.from({ length: type === 0 ? 4 : 60 }, (_, i) => ad(`t${type + 1}-${i}`, type + 1, { reviewStatus: i === 40 ? "curated" : "auto_tagged" }))).flat();
const sample = sampleAds(many, 100);
assert.equal(sample.length, 100);
assert.equal(new Set(sample.map((item) => item.id)).size, 100);
for (let type = 1; type <= 13; type += 1) assert.ok(sample.filter((item) => item.archetypeNo === type).length >= 3, `type ${type} is in the sample`);
assert.ok(sample.filter((item) => item.reviewStatus === "curated").length >= 12, "picked by hand come first");
assert.deepEqual(sampleAds([...many].reverse(), 100).map((item) => item.id).sort(), sample.map((item) => item.id).sort(), "the order of the library does not change the sample");
assert.equal(sampleAds(many, 30).length, 30);
assert.equal(new Set(sampleAds(many, 30).map((item) => item.archetypeNo)).size, 13);
assert.equal(sampleAds(ads.slice(0, 1), 30).length, 1);

// Prices: a batch costs half.
assert.equal(claudeCost("claude-sonnet-5-6", { input: 1_000_000, output: 100_000 }), 3);
assert.equal(claudeCost("claude-sonnet-5-6", { input: 1_000_000, output: 100_000 }, true), 1.5);
const whole = claudeCost("claude-sonnet-5-6", readingTokens(1080), true);
assert.ok(whole > 12 && whole < 30, `the whole library costs ${whole}`);

const params = claudeParams({ model: "m", system: "s", content: "c", schema: { type: "object" } });
assert.ok(!("temperature" in params) && !("thinking" in params) && !("tool_choice" in params), "settings the model refuses are left out");
const text = (value: string) => [{ type: "text", text: value, citations: null }] as never;
assert.deepEqual(claudeAnswer({ stop_reason: "end_turn", content: text('{"a":1}') }), { value: { a: 1 }, problem: null });
for (const reason of ["refusal", "max_tokens", "schema_enforcement_failed"]) assert.ok(claudeAnswer({ stop_reason: reason as never, content: text('{"a":1}') }).problem, `${reason} is not an answer`);
assert.ok(claudeAnswer({ stop_reason: "end_turn", content: [] as never }).problem);
console.log("blueprint plan ok");
