import assert from "node:assert/strict";
import { panelCredit } from "./types";

const mock = { copy: "mock" as const, image: "mock" as const };
const live = { copy: "mock" as const, image: "higgsfield" as const };
const both = { copy: "gemini" as const, image: "higgsfield" as const };
const claude = { copy: "anthropic" as const, image: "higgsfield" as const };

assert.equal(panelCredit("kit", live), "");
assert.equal(panelCredit("options", live), "");
assert.equal(panelCredit("hooks", mock), "Mock copy");
assert.equal(panelCredit("hooks", both), "Gemini");
assert.equal(panelCredit("hooks", claude), "Claude");
assert.equal(panelCredit("results", live), "Higgsfield image · Mock copy");
assert.equal(panelCredit("editor", both), "Higgsfield image · Gemini");
assert.equal(panelCredit("editor", claude), "Higgsfield image · Claude");
assert.equal(panelCredit("results", mock), "Mock visual · Mock copy");

console.log("panel credit ok");
