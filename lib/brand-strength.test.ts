import assert from "node:assert/strict";
import { brandStrength } from "@/lib/brand-strength";
import { coerceBrandKit } from "@/lib/generate/types";

const bare = coerceBrandKit({ name: "Cue", website: "https://example.com" })!;
const empty = brandStrength(bare);
assert.equal(empty.score, 0);
assert.equal(empty.done, 0);
assert.equal(empty.missing[0].id, "logo");
assert.equal(empty.items.reduce((sum, item) => sum + item.weight, 0), 100);

// Blank text and turned-down competitors count for nothing.
const blank = coerceBrandKit({ name: "Cue", website: "https://example.com", voice: "  ", proof: [" "], business: { competitors: [{ name: "Acme", state: "rejected" }] } })!;
assert.equal(brandStrength(blank).score, 0);

const full = coerceBrandKit({
  name: "Cue",
  website: "https://example.com",
  logo: { primary: "https://example.com/logo.svg" },
  colors: ["#ffffff", "#111111"],
  fonts: ["Inter"],
  voice: "Plain and warm.",
  proof: ["Cut reply time by 40%"],
  quotes: [{ text: "The team finally works from one inbox, and nothing slips.", name: "Jana" }],
  business: {
    summary: "A shared inbox.",
    goals: ["demos"],
    buyers: [{ name: "Heads of support" }],
    positioning: "One inbox for every channel.",
    customers: ["Acme"],
    competitors: [{ name: "Acme", state: "confirmed" }],
  },
})!;
assert.equal(brandStrength(full).score, 100);
assert.equal(brandStrength(full).missing.length, 0);

// Each thing filled in moves the score up.
assert.equal(brandStrength({ ...bare, voice: "Plain and warm." }).score, 10);
console.log("brand strength ok");
