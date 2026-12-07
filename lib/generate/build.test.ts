import assert from "node:assert/strict";
import { phaseAtLeast, phaseLabel } from "./build";

assert.equal(phaseLabel("frame"), "Picking archetype");
assert.equal(phaseLabel("blocks"), "Picking archetype");
assert.equal(phaseLabel("headline"), "Writing headline");
assert.equal(phaseLabel("visual"), "Generating visual");
assert.equal(phaseLabel("review"), "Reviewing");
assert.equal(phaseAtLeast("copy", "blocks"), true);
assert.equal(phaseAtLeast("ground", "headline"), false);

console.log("build phases ok");
