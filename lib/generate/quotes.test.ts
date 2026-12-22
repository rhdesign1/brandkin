import assert from "node:assert/strict";
import { googleFamily } from "@/lib/brand-fonts";
import { brandName, verifiedQuotes } from "@/lib/generate/extract";
import { pickQuote } from "@/lib/generate/run";
import { asQuotes, coerceBrandKit, quoteByline } from "@/lib/generate/types";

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
assert.equal(pickQuote(kit, 0)?.name, "Jana");
assert.equal(pickQuote(kit, 1)?.name, "Petr");
assert.equal(pickQuote(null, 0), null);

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
