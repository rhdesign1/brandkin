import assert from "node:assert/strict";
import { isOrder, isQuestion, readChange, readType } from "@/lib/ask/order";

for (const text of [
  "Make four ads for finance teams",
  "make ads about our new pricing",
  "Please create a LinkedIn ad for the webinar",
  "Can you make ads for agencies?",
  "Udělej reklamy na webinář",
  "vygeneruj 4 reklamy pro CFO",
]) assert.equal(isOrder(text), true, text);

for (const text of [
  "How do I make ads that convert?",
  "Which ads here would work for Cue?",
  "Write five headlines for finance teams",
  "Create headlines for my ads",
  "Navrhni nadpisy pro reklamy",
  "Jak udělat dobrou reklamu",
  "What do my competitors advertise now?",
  "Make it shorter",
  "Should we make ads with a stat?",
]) assert.equal(isOrder(text), false, text);

assert.equal(isQuestion("Is the second one bolder"), true);
assert.deepEqual(readChange("more like #2"), { kind: "like", index: 2 });
assert.deepEqual(readChange("make it bolder"), { kind: "bolder" });
assert.deepEqual(readChange("try a stat hook"), { kind: "stat" });
assert.equal(readChange("which one is bolder?"), null);
assert.equal(readChange("shorter headline please"), null);
assert.equal(readChange("I want the copy to talk about how bolder teams close their books in half the time"), null);
assert.equal(readType("Make four before and after ads"), 2);
assert.equal(readType("Make comparison ads against spreadsheets"), 6);
assert.equal(readType("Udělej reklamy s citací zákazníka"), 4);
assert.equal(readType("Make four ads for agencies"), null);
console.log("order ok");
