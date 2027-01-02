import assert from "node:assert/strict";
import { fillProfile } from "./fill-profile";
import { coerceBrandKit, type BrandKit } from "./types";

const kit = (more: Record<string, unknown>) => coerceBrandKit({ name: "Cue", website: "https://cue.example", ...more }) as BrandKit;
const base = kit({ source: "scraped", voice: "Cue brings every channel into one platform.", proof: ["Official partner"], colors: [{ hex: "#3322cc", role: "accent" }], ctas: [], business: { summary: "", products: [], problem: "Mine, typed by hand" } });
const fresh = kit({ source: "extracted", summaryProvider: "gemini", voice: "Plain and direct.", audience: "Service managers", ctas: ["Book a demo"], proof: ["Another line"], colors: [{ hex: "#ff0000", role: "accent" }], business: { summary: "One inbox for service teams.", products: [{ name: "Inbox", detail: "Every channel in one list" }], problem: "Read from the site" } });
const { kit: merged, filled } = fillProfile(base, fresh);
// Empty fields are filled; what the person has stays, and so does the look.
assert.equal(merged.business.summary, "One inbox for service teams.");
assert.equal(merged.business.products.length, 1);
assert.equal(merged.business.problem, "Mine, typed by hand");
assert.deepEqual(merged.proof, ["Official partner"]);
assert.deepEqual(merged.ctas, ["Book a demo"]);
assert.equal(merged.audience, "Service managers");
assert.equal(merged.colors[0]?.hex, base.colors[0]?.hex);
// The description a thin first read kept as the voice gives way to how they write.
assert.equal(merged.voice, "Plain and direct.");
assert.equal(merged.source, "extracted");
assert.ok(filled.includes("what you do") && filled.includes("products") && filled.includes("buttons") && filled.includes("voice") && !filled.includes("proof") && !filled.includes("the problem you solve"));
// A kit read properly keeps its voice, and a reading that found nothing changes nothing.
assert.equal(fillProfile({ ...base, source: "extracted" }, fresh).kit.voice, base.voice);
assert.deepEqual(fillProfile(base, kit({ voice: "" })).filled, []);
console.log("fill profile ok");
