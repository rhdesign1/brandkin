import assert from "node:assert/strict";
import { googleFamily } from "@/lib/brand-fonts";
import { brandName, verifiedQuotes } from "@/lib/generate/extract";
import { quoteParts } from "@/lib/generate/concept";
import { stockOf } from "@/lib/generate/readiness";
import { asQuotes, coerceBrandKit, quoteByline } from "@/lib/generate/types";
import { mergeProofs } from "@/lib/proof/proofs";

const page = [
  "“Cuedesk cut our first response time in half and the team finally works from one inbox.” Jana Novak, Head of Support, Acme",
  "We bring WhatsApp, phone and email into one platform.",
];

// A quote the page prints survives, whatever its quote marks and spacing.
const kept = verifiedQuotes([{ text: "Cuedesk cut our first response time in half and the team finally  works from one inbox.", name: "Jana Novak", role: "Head of Support", company: "Acme" }], page);
assert.equal(kept.length, 1);
assert.equal(kept[0].text.startsWith("Cuedesk cut"), true);

// Words the page never printed, or the company praising itself with no customer named, are dropped.
assert.equal(verifiedQuotes([{ text: "Cuedesk tripled our revenue in a single quarter, no question.", name: "Jana Novak", company: "Acme" }], page).length, 0);
assert.equal(verifiedQuotes([{ text: "We bring WhatsApp, phone and email into one platform.", name: "", role: "", company: "" }], page).length, 0);
assert.equal(verifiedQuotes(undefined, page).length, 0);

assert.equal(quoteByline({ text: "x", name: "Jana Novak", role: "Head of Support", company: "Acme" }), "Jana Novak, Head of Support, Acme");
assert.equal(quoteByline({ text: "x", name: "", role: "", company: "Acme" }), "Acme");
assert.equal(asQuotes([{ text: "“Short.”", name: "A" }]).length, 0);

// The quote card takes the shorter quotes first and rotates through them.
const kit = coerceBrandKit({
  name: "Cue",
  website: "https://example.com",
  quotes: [
    { text: "A".repeat(260), name: "Long", role: "", company: "" },
    { text: "The team finally works from one inbox, and nothing slips.", name: "Jana", role: "", company: "Acme" },
    { text: "Our customers get answers on the channel they already use.", name: "Petr", role: "", company: "Beta" },
  ],
});
const parts = quoteParts(stockOf(kit, mergeProofs(kit, null)).quotes);
assert.deepEqual(parts.map((part) => part.proof.person), ["Jana", "Petr"]);
// One long quote is cut at whole sentences only, and every piece stands in it word for word.
const long = "We moved four hundred agents onto it in a week and nobody asked for training. Our customers now get an answer in the channel they wrote from. I would not go back to five inboxes, not for any price.";
const cut = quoteParts([{ id: "q", kind: "quote", text: long.repeat(2), value: "", person: "Eva", role: "", company: "Acme", sourceUrl: "", sourceNote: "", verified: true }]);
assert.ok(cut.length >= 3 && cut.every((part) => long.repeat(2).includes(part.text) && /[.!?]$/.test(part.text)));
assert.deepEqual(quoteParts([]), []);

// Site copies of Inter load the Google family.
assert.equal(googleFamily("Inter Display"), "Inter");
assert.equal(googleFamily("Inter Variable Variable Regular"), "Inter");
assert.equal(googleFamily("Space Grotesk"), "Space Grotesk");

// The brand's name comes from the part of the title the domain spells, not the first descriptive part.
assert.equal(brandName("AI Customer Service Platform | WhatsApp, Phone &amp; Email | Cue", "www.cuedesk.com"), "Cue");
assert.equal(brandName("Linear – Plan and build products", "linear.app"), "Linear");
assert.equal(brandName("Acme", "acme.com"), "Acme");
assert.equal(brandName("The calendar for busy teams | Zync", "getzync.io"), "Zync");
assert.equal(brandName("", "www.example.com"), "example.com");

console.log("quotes ok");
// A title that only lists what the product does names nobody: the site's own name for itself does, or else the domain.
assert.equal(brandName("Notes, Chat, Dictation", "www.sandbar.com"), "Sandbar");
assert.equal(brandName("Notes, Chat, Dictation", "www.sandbar.com", "Sandbar Inc"), "Sandbar Inc");
assert.equal(brandName("Audienceful: Agentic Email Marketing Automation", "www.audienceful.com"), "Audienceful");
assert.equal(brandName("The calendar for busy teams | Zync", "getzync.io", "Zync"), "Zync");
