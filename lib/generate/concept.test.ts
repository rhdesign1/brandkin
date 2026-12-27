import assert from "node:assert/strict";
import { kitProofs, mergeProofs, proofKey, type BrandProof } from "../proof/proofs";
import { FAMILY_IDS } from "../render/families";
import { briefProof, chooseAlone, copySystem, lineProblem, looseJson, numberSources, ownDraft, readDraft, short, statOf, unsigned, vetted, vettedExtras } from "./concept";
import { readChoice } from "./director";
import { figureIn, labelOf, numbersIn, strayNumbers } from "./numbers";
import { familiesFor, fitting, gapsFor, stockOf } from "./readiness";
import { guardFor } from "./starts";
import { blankKitFields, coerceBrandKit } from "./types";

// Numbers are read by value, and names or phrases that hold a digit are no claims.
assert.deepEqual(numbersIn("10,000+ teams, 10k agents, 3x faster, $1.5M saved, 62%").map((item) => item.value), [10000, 10000, 3, 1500000, 62]);
assert.deepEqual(numbersIn("B2B teams on G2, 24/7, in 3D, Office365 and SOC2"), []);
assert.deepEqual(strayNumbers(["Cut response time by 62% in 3 weeks"], ["Cuts first response time by 62%"]), ["3"]);
assert.deepEqual(strayNumbers(["10k teams"], ["Used by 10,000 teams"]), []);
assert.equal(figureIn("In 2024, 196% higher response rates"), "196%");
assert.equal(labelOf("196% higher response rates.", "196%"), "higher response rates");
assert.equal(labelOf("Cuts response time by 62%.", "62%"), "Cuts response time by 62%");

const kit = coerceBrandKit({
  ...blankKitFields(), name: "Cue", website: "https://www.cuedesk.com/", proof: ["196% higher response rates", "Works with your phone system"],
  quotes: [{ text: "The team finally works from one inbox, and nothing slips.", name: "Jana Novak", role: "Head of Support", company: "Acme" }],
  business: { summary: "Cue brings every channel into one inbox. It works with your phones.", customers: ["Acme"], competitors: [{ name: "Front", domain: "front.com" }], products: [{ name: "Inbox", detail: "All channels in one place" }, { name: "Calls", detail: "Phone next to chat" }, { name: "Reports", detail: "See who waits" }] },
})!;

// Every line the brand lists counts, with the table or without it: nothing waits for a yes.
assert.ok(mergeProofs(kit, null).every((proof) => proof.verified));
assert.ok(mergeProofs(kit, []).every((proof) => proof.verified));
const [first] = kitProofs(kit);
assert.deepEqual([first.kind, first.value, first.sourceUrl], ["number", "196%", "https://cuedesk.com"]);
const kept: BrandProof = { ...first, id: "db1", verified: true, sourceNote: "Customer survey, 2026" };
assert.equal(mergeProofs(kit, [kept])[0].id, "db1");
assert.equal(mergeProofs(kit, [kept])[0].sourceNote, "Customer survey, 2026");
// A line that was changed is another line: it counts, and the old one's source does not follow it. A kept "no" takes nothing out.
assert.deepEqual([mergeProofs({ ...kit, proof: ["300% higher response rates"] }, [kept])[0].verified, mergeProofs({ ...kit, proof: ["300% higher response rates"] }, [kept])[0].sourceNote], [true, ""]);
assert.equal(mergeProofs(kit, [{ ...kept, verified: false }])[0].verified, true);
assert.equal(proofKey("quote", "“One  inbox.”"), proofKey("quote", "one inbox."));

const unproven = { ...kit, proof: [], claims: [], quotes: [] };
const bare = stockOf(unproven, mergeProofs(unproven, []));
const full = stockOf(kit, mergeProofs(kit, null));
assert.equal(fitting("stat", bare), "headline");
assert.equal(fitting("stat", bare, "We cut costs by 40%"), "stat");
assert.equal(fitting("stat", full), "stat");
assert.equal(fitting("ui_crop", full), "split");
assert.equal(fitting("logo_wall", full), "headline");
assert.deepEqual(gapsFor(3, bare).map((gap) => gap.need), ["proof_number"]);
assert.match(gapsFor(3, bare)[0].text, /real number/);
assert.deepEqual(gapsFor(3, full), []);
// A type another layout can carry has no gap.
assert.deepEqual(gapsFor(1, bare), []);
assert.equal(familiesFor(9)[0] === "checklist" || familiesFor(9)[0] === "grid", true);

// What a headline may not hold: a number nobody proved, another company, its words.
const guard = guardFor([{ company: "Ramp Inc.", texts: ["Ramp closes your books in three days flat"] }], kit, "Ads for support leads");
const sources = numberSources(kit, full.facts, "Ads for support leads");
assert.equal(lineProblem("196% more replies", sources, guard), null);
assert.equal(lineProblem("62% more replies", sources, guard), "number");
assert.equal(lineProblem("Better than Ramp", sources, guard), "name");
assert.equal(lineProblem("Leave Front behind", sources, guard), "name");
assert.equal(lineProblem("The answer in front of you", sources, guard), null);
assert.equal(lineProblem("It closes your books in minutes", sources, guard), "copied");
// A competitor the brief names may be named.
assert.equal(lineProblem("Leave Front behind", sources, guardFor([], kit, "Compare us with Front")), null);

assert.deepEqual(vetted(["62% faster", "One inbox for all of it", "Every channel your customers already use, answered from one single place by the whole team at once"], "headline", sources, guard)[0], "One inbox for all of it");
const extras = vettedExtras({ items: ["Answer chats", "Take calls", "Reply in 5 minutes", "See who waits"], note: { title: "Better than Ramp", detail: "" }, before: { label: "Before", lines: ["Five tabs"] }, after: { label: "After", lines: ["1 inbox"] } }, sources, guard);
assert.deepEqual(extras.items, ["Answer chats", "Take calls", "See who waits"]);
assert.ok(!extras.note && !extras.before && !extras.after);

// Copy read from an answer, with text around it and quote marks taken off.
const draft = readDraft('Sure: {"headlines":["“One inbox”","One inbox","Stop switching tabs"],"body":"B","cta":"Book","picture":"A support lead answers a phone at a desk by the window."}');
assert.deepEqual(draft?.headlines, ["One inbox", "Stop switching tabs"]);
assert.ok(draft?.scene);
assert.equal(readDraft("no"), null);
for (const id of FAMILY_IDS) assert.ok(copySystem(id).includes('"headlines"'));

// Alone, the set does not say one line twice; a director's answer counts only where it names a line there is.
assert.deepEqual(chooseAlone([["One inbox", "A"], ["One inbox", "Calls next to chat"], ["Every channel"]]), [0, 1, 0]);
const ads = [{ family: "split" as const, type: "", headlines: ["a", "b"] }, { family: "split" as const, type: "", headlines: ["c"] }];
assert.deepEqual(readChoice({ ads: [{ ad: 0, headline: 1 }, { ad: 1, headline: 4 }] }, ads), [1, null]);

// The figure and its source come from the proof; a label with a number of its own does not replace the brand's words.
assert.deepEqual(statOf(kept, "3x more replies", kit), { figure: "196%", label: "higher response rates", source: "Customer survey, 2026" });
assert.equal(statOf(first, "more replies to customers", kit).source, "cuedesk.com");
assert.equal(briefProof("Make ads about our launch. We cut costs by 40% last year.")?.value, "40%");
assert.equal(briefProof("Make 4 ads for banks"), null);

// The brand's own lines never repeat what the person typed.
assert.ok(ownDraft(kit, "checklist", 0).extras.items?.length === 3);
// A cut text ends where a part of the sentence ends, or is left out.
assert.equal(short("Every task of the month with its owner and due date.", 9), "Every task of the month with its owner");
assert.equal(short("Matches accounts to the bank and flags differences", 9), "Matches accounts to the bank and flags differences");
assert.equal(short("Plans the day, moves jobs and tells every customer who waits", 5), "Plans the day, moves jobs");
assert.equal(short("Plans the day, moves jobs and tells every customer who waits", 4), "Plans the day");
assert.equal(short("One very long name without any natural end", 4), "");
assert.ok(!ownDraft(null, "split", 0).headlines.includes("Make 4 ads"));

// A unit that follows the number is set large with it; anything else stays in the words under it.
{
  const proof = (text: string, value: string) => ({ id: "p", kind: "number" as const, text, value, person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true });
  assert.deepEqual(statOf(proof("Customers close the month in 4 days instead of 11", "4"), undefined, null), { figure: "4 days", label: "instead of 11", source: "" });
  assert.deepEqual(statOf(proof("196% higher response rates", "196%"), "higher response rates", null), { figure: "196%", label: "higher response rates", source: "" });
  assert.equal(statOf(proof("Saves 12 hours a week for every planner", "12"), "hours saved a week", null).figure, "12 hours");
}
{
  const proof = (text: string, value: string) => ({ id: "p", kind: "number" as const, text, value, person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true });
  // The writer's words may hold the fact's other number, never one of their own, and never the big one again.
  assert.deepEqual(statOf(proof("Customers close the month in 4 days instead of 11", "4"), "days to close the month, down from 11", null), { figure: "4 days", label: "to close the month, down from 11", source: "" });
  assert.equal(statOf(proof("Customers close the month in 4 days instead of 11", "4"), "days to close, down from 12", null).label, "instead of 11");
  assert.equal(statOf(proof("Customers close the month in 4 days instead of 11", "4"), "4 days to close the month", null).label, "instead of 11");
}
{
  // A line comes as plain words: what was struck out is gone, what was bold is only said.
  assert.deepEqual(readDraft('{"headlines":["~~Taking ETA calls~~ Fieldwharf sends **on-the-way** texts"]}')?.headlines, ["Fieldwharf sends on-the-way texts"]);
  // What trails after the number is no label; the headline then stands under the number.
  const proof = { id: "p", kind: "number" as const, text: "Our response rates and NPS scores have increased by 196% and 14%, respectively", value: "196%", person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true };
  assert.equal(statOf(proof, undefined, null).label, "");
  assert.equal(statOf(proof, "higher response rates on WhatsApp", null).label, "higher response rates on WhatsApp");
}
{
  // The writer names what the big number measures without the number. Those words are kept, and set under the number with its unit.
  const draft = readDraft('{"headlines":["Close the month before the second week starts"],"stat":{"label":"days to close the month, down from 11"}}');
  assert.equal(draft?.statLabel, "days to close the month, down from 11");
  const proof = { id: "p", kind: "number" as const, text: "Customers close in 4 days instead of 11", value: "4", person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true };
  assert.deepEqual(statOf(proof, draft?.statLabel, null), { figure: "4 days", label: "to close the month, down from 11", source: "" });
}

{
  // The words under the number are one phrase: what hangs on after a dash is left off.
  const proof = { id: "p", kind: "number" as const, text: "Customers close in 4 days instead of 11", value: "4", person: "", role: "", company: "", sourceUrl: "", sourceNote: "", verified: true };
  assert.deepEqual(statOf(proof, "per month-end close, down from 11 — Ledgerfen customers", null), { figure: "4 days", label: "per month-end close, down from 11", source: "" });
}
console.log("concept ok");

// An answer cut off half way still gives its headlines; one that never held an object gives nothing.
{
  const cut = '{"headlines":["Reply from one inbox","Every channel, one place"],"body":"We answer faster.","items":["WhatsApp","Phone","Ema';
  assert.deepEqual(looseJson(cut), { headlines: ["Reply from one inbox", "Every channel, one place"], body: "We answer faster.", items: ["WhatsApp", "Phone"] });
  assert.deepEqual(readDraft(cut)?.headlines, ["Reply from one inbox", "Every channel, one place"]);
  assert.deepEqual(readDraft('Here you go:\n```json\n{"title":"One inbox for five channels","body":"A comma, and a brace } inside a string."}\n```')?.headlines, ["One inbox for five channels"]);
  assert.equal(readDraft("I cannot write that."), null);
  assert.equal(looseJson('{"headlines":["Only one'), null);
}

// A post is the brand's own: a name signed under it is taken off, a dash inside a sentence stays.
{
  assert.equal(unsigned("I let go of my ring. The words were already in my draft.\n\n— Maya Ellis"), "I let go of my ring. The words were already in my draft.");
  assert.equal(unsigned("We answer in minutes. - Jan Novák, Head of Support"), "We answer in minutes.");
  assert.equal(unsigned("One inbox - five channels. We built it for support teams."), "One inbox - five channels. We built it for support teams.");
  assert.equal(readDraft('{"headlines":["We moved every channel into one inbox"],"body":"Nothing slips now.\\n\\n— Maya Ellis"}')?.body, "Nothing slips now.");
  assert.match(copySystem("post"), /never sign it and never name a person/);
}
