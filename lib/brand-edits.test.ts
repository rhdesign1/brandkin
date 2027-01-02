import assert from "node:assert/strict";
import { applyEdits } from "@/lib/brand-edits";
import { coerceBrandKit } from "@/lib/generate/types";

const base = coerceBrandKit({
  name: "Cue",
  website: "https://example.com",
  colors: ["#ffffff", "#111111"],
  proof: ["Cut reply time by 40%"],
  business: { summary: "A shared inbox.", products: [{ name: "Inbox" }], buyers: [{ name: "Heads of support", detail: "Slow replies" }] },
})!;

// Only what was edited goes over the current brand; the rest keeps what was saved meanwhile.
const current = { ...base, voice: "Plain.", business: { ...base.business, positioning: "One inbox." } };
const draft = { ...base, name: " Cue Desk ", business: { ...base.business, summary: "An inbox for support." } };
const saved = applyEdits(current, base, draft);
assert.equal(saved.name, "Cue Desk");
assert.equal(saved.voice, "Plain.");
assert.equal(saved.business.positioning, "One inbox.");
assert.equal(saved.business.summary, "An inbox for support.");
assert.equal(saved.business.products, current.business.products);
assert.equal(saved.proof, current.proof);

// Lines added and never filled in are dropped, details of the ones that stay are kept.
const lists = applyEdits(base, base, { ...base, proof: [...base.proof, "  "], business: { ...base.business, buyers: [{ ...base.business.buyers[0], name: "Support leads" }, { name: "", detail: "", share: null }], customers: ["Acme ", "Acme", ""] } });
assert.deepEqual(lists.proof, ["Cut reply time by 40%"]);
assert.deepEqual(lists.business.buyers.map((item) => [item.name, item.detail]), [["Support leads", "Slow replies"]]);
assert.deepEqual(lists.business.customers, ["Acme"]);

// Nothing edited, nothing changed.
assert.deepEqual(applyEdits(current, base, base), current);
console.log("brand edits ok");
