import assert from "node:assert/strict";
import { blockedBrandMarks, groupBrands } from "./brand-groups";

const items = [
  { id: "1", company: "Mews", taste_score: 0.2 },
  { id: "2", company: "Mews", taste_score: 0.4 },
  { id: "3", company: "GitGuardian", taste_score: null },
  { id: "4", company: "Northwind", taste_score: null },
  { id: "5", company: "Northwind", taste_score: null },
  { id: "6", company: "Northwind", taste_score: null },
];

const groups = groupBrands(items, [
  { company_key: "gitguardian", company: "GitGuardian", status: "block" },
  { company_key: "mews", company: "Mews", status: "allow" },
]);

assert.deepEqual(groups.map((group) => group.key), ["gitguardian", "mews", "northwind"]);
assert.equal(groups[0].status, "block");
assert.equal(groups[1].items.length, 2);
assert.equal(groups[1].taste, 0.3);
assert.equal(groups[2].items.length, 3);
assert.deepEqual(blockedBrandMarks(groups.map((group) => ({ company_key: group.key, company: group.company, status: group.status }))), {
  gitguardian: "block",
});

console.log("brand-groups ok");
