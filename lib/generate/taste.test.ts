import assert from "node:assert/strict";
import { pickReferences } from "@/lib/generate/references";
import { tasteBoost, tasteOf, type Signal } from "@/lib/generate/taste";
import { formatById } from "@/lib/generate/types";
import type { FamilyId } from "@/lib/render/families";
import type { Ad } from "@/lib/types";

const now = Date.parse("2026-12-24T12:00:00Z");
const at = (days: number) => new Date(now - days * 86_400_000).toISOString();
const said = (kind: string, variant: string, family: FamilyId, rest: Partial<Signal> = {}): Signal => ({ kind, variant, at: at(1), own: true, type: 1, family, ref: null, ...rest });

const one = tasteOf([said("liked", "a", "split")], now);
const many = tasteOf([1, 2, 3, 4].map((n) => said("exported", `a${n}`, "split")), now);
assert.ok(one.families.split! > 0.2 && one.families.split! < 0.4 && many.families.split! > 0.45);
// Exporting twice is one export, the last vote is the one that holds, and only opening an ad says nothing.
assert.deepEqual(tasteOf([said("exported", "a", "split"), said("exported", "a", "split")], now).families, tasteOf([said("exported", "a", "split")], now).families);
assert.ok(tasteOf([said("liked", "a", "split", { at: at(3) }), said("disliked", "a", "split", { at: at(2) })], now).families.split! < 0);
assert.equal(tasteOf([said("opened", "a", "split")], now).signals, 0);
// Old signals fade, other people's count half.
const old = tasteOf([said("liked", "a", "split", { at: at(270) })], now).families.split!;
const shared = tasteOf([said("liked", "a", "split", { own: false })], now).families.split!;
assert.ok(old < shared && shared < one.families.split!);
assert.equal(tasteBoost(null, { id: "x", family: "split", type: 1 }, true), 0);
assert.ok(tasteBoost(one, { id: "x", family: "split", type: 1 }, false) > tasteBoost(one, { id: "x", family: "split", type: 1 }, true));

// Feedback measurably changes the ranking: over many runs the liked layout comes first more often, the disliked one less.
const library = Array.from({ length: 40 }, (_, index) => ({ id: `l${index}`, company: `Co ${index}`, archetypeNo: 1, layout: index % 2 ? "split_text_visual" : "full_bleed_photo", hookType: null, format: "single image", platform: "LinkedIn", reviewStatus: "approved", visualTags: [] }) as unknown as Ad);
const firsts = (signals: Signal[]) => {
  const taste = signals.length ? tasteOf(signals, now) : null;
  const picks = Array.from({ length: 200 }, (_, run) => pickReferences(library, { brief: "", kit: null, format: formatById("li-1-1"), request: { goal: null, archetypeNo: 1 }, count: 4, seed: `run ${run}`, taste })[0].family);
  return picks.filter((family) => family === "split").length / picks.length;
};
const before = firsts([]);
const after = firsts([1, 2, 3].map((n) => said("liked", `a${n}`, "split")));
const against = firsts([1, 2, 3].map((n) => said("disliked", `a${n}`, "split")));
assert.ok(before > 0.35 && before < 0.65, `before ${before}`);
assert.ok(after > 0.9, `after ${after}`);
assert.ok(against < 0.1, `against ${against}`);
// Four ads still differ in layout.
const mixed = pickReferences(library, { brief: "", kit: null, format: formatById("li-1-1"), request: { goal: null, archetypeNo: 1 }, count: 4, seed: "s", taste: tasteOf([1, 2, 3].map((n) => said("liked", `a${n}`, "split")), now) });
assert.ok(new Set(mixed.map((item) => item.family)).size > 1);
console.log("taste ok", { before, after, against });
