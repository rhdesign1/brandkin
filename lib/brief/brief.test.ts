import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { planAds, type RunPlan } from "@/lib/generate/run";
import { coerceBrandKit, formatById } from "@/lib/generate/types";
import { docxText, unzipFile } from "./docx";
import { asBriefAds, parseBrief, shapeOf } from "./parse";

for (const key of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "HIGGSFIELD_API_KEY", "HF_KEY"]) delete process.env[key];

/** A zip with these files, deflated or stored, as Word writes one. */
function zip(files: { name: string; data: Buffer; stored?: boolean }[]): Buffer {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let at = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, "utf8");
    const packed = file.stored ? file.data : deflateRawSync(file.data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(file.stored ? 0 : 8, 8);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(file.data.length, 22);
    head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(file.stored ? 0 : 8, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(file.data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    local.push(head, name, packed);
    central.push(entry, name);
    at += 30 + name.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, directory, end]);
}

const p = (text: string, style = "") => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ""}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const row = (label: string, value: string) => `<w:tr><w:tc>${p(label)}</w:tc><w:tc>${p(value)}</w:tc></w:tr>`;
const ad = (title: string, parts: [string, string][]) => `${p(title)}<w:tbl>${parts.map(([label, value]) => row(label, value)).join("")}</w:tbl>`;
const body = [
  p("Acme ABM brief", "Title"),
  p("Nine ads for two audiences."),
  p("Instructions for whoever builds this", "Heading2"),
  p("Use real product screenshots. No stock art."),
  p("Only use stats that are signed off."),
  p("Verified customer quotes", "Heading2"),
  p("Dana Reyes, Service Director, Northfield Motors"),
  p("“We answer in minutes &amp; customers notice.” Approved for use."),
  p("1. Head of Sales", "Heading1"),
  ad("1. Pain hook", [["Caption (intro text)", "Every missed call is a customer who may not call back."], ["On the image", "Missed calls are costing you revenue"], ["Platform headline", "Free 30-minute walkthrough."], ["CTA button", "Learn More"], ["Style anchor", "A real, lived-in scene, not an icon."]]),
  ad("2. Proof (decrease)", [["Caption (intro text)", "Calls fell by half."], ["On the image", "▼ 50% DECREASE IN INBOUND CALLS"], ["Platform headline", "See how they did it."], ["CTA button", "Read More"], ["Style anchor", "Downward arrow, number as hero."]]),
  ad("3. Proof (testimonial)", [["Caption (intro text)", "In their words."], ["On the image", "“We answer in minutes &amp; customers notice.” — Dana Reyes, Service Director, Northfield Motors"], ["Platform headline", "Hear it from a dealer."], ["CTA button", "Watch Video"], ["Style anchor", "A named person and their words."]]),
  p("2. Service Manager", "Heading1"),
  ad("1. Proof (increase)", [["Caption (intro text)", "Survey response went up."], ["On the image", "▲ SURVEY RESPONSE: 30% → 85%"], ["Platform headline", "More answers, less chasing."], ["CTA button", "Book a Demo"], ["Style anchor", "Upward arrow."]]),
].join("");
const xml = `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
const docx = zip([{ name: "[Content_Types].xml", data: Buffer.from("<Types/>"), stored: true }, { name: "word/document.xml", data: Buffer.from(xml, "utf8") }]);

// A Word file is opened without a library: its text comes out in order, a table's row as its cells, headings marked.
assert.equal(unzipFile(docx, "[Content_Types].xml")?.toString(), "<Types/>");
assert.equal(unzipFile(docx, "word/missing.xml"), null);
assert.equal(unzipFile(Buffer.from("not a zip at all"), "word/document.xml"), null);
assert.equal(docxText(Buffer.from("not a zip at all")), "");
const text = docxText(docx);
assert.match(text, /^# Acme ABM brief\nNine ads for two audiences\.\n## Instructions for whoever builds this/);
assert.match(text, /On the image \| Missed calls are costing you revenue/);
assert.match(text, /customers notice\.” Approved/, "entities are read");

// The brief: its ads with every part, in their groups, and what goes with them.
const brief = parseBrief(text);
assert.equal(brief.title, "Acme ABM brief");
assert.deepEqual(brief.rules, ["Use real product screenshots. No stock art.", "Only use stats that are signed off."]);
assert.deepEqual(brief.quotes, [{ text: "We answer in minutes & customers notice.", name: "Dana Reyes", role: "Service Director", company: "Northfield Motors" }]);
assert.deepEqual(brief.personas, ["Head of Sales", "Service Manager"]);
assert.deepEqual(brief.ads.map((item) => [item.id, item.persona, item.kind]), [["1-1", "Head of Sales", "Pain hook"], ["1-2", "Head of Sales", "Proof (decrease)"], ["1-3", "Head of Sales", "Proof (testimonial)"], ["2-1", "Service Manager", "Proof (increase)"]]);
assert.deepEqual(brief.ads[0], { id: "1-1", persona: "Head of Sales", kind: "Pain hook", caption: "Every missed call is a customer who may not call back.", onImage: "Missed calls are costing you revenue", headline: "Free 30-minute walkthrough.", cta: "Learn More", anchor: "A real, lived-in scene, not an icon." });
// The same brief written as lines reads the same.
const typed = parseBrief("Spring brief\n\nAd 1\nOn the image: Missed calls cost you\nHeadline: Free walkthrough\nCTA: Learn More\n\nAd 2\nImage text: Half the calls\nPrimary text: Calls fell.\nButton: Read More\n");
assert.deepEqual(typed.ads.map((item) => [item.kind, item.onImage, item.headline, item.caption, item.cta]), [["Ad 1", "Missed calls cost you", "Free walkthrough", "", "Learn More"], ["Ad 2", "Half the calls", "", "Calls fell.", "Read More"]]);
// A document that is not a brief holds no ads.
assert.equal(parseBrief("Minutes of the meeting\nWe talked about the budget.\nNext steps: none.").ads.length, 0);

// What each ad is, from its own words: a number led by its arrow, a customer's signed words, or a line.
assert.deepEqual(shapeOf(brief.ads[1]), { layout: "stat", archetypeNo: 3, figure: "▼ 50%", label: "DECREASE IN INBOUND CALLS" });
assert.deepEqual(shapeOf(brief.ads[3]), { layout: "stat", archetypeNo: 3, figure: "▲ 30% → 85%", label: "SURVEY RESPONSE" });
assert.deepEqual(shapeOf(brief.ads[2]), { layout: "quote", archetypeNo: 4, text: "We answer in minutes & customers notice.", name: "Dana Reyes", role: "Service Director", company: "Northfield Motors" });
assert.deepEqual(shapeOf(brief.ads[0]), { layout: null, archetypeNo: 7 });
assert.equal(shapeOf({ kind: "Proof (case study)", onImage: "▲ +196% response rate. ▲ +14 NPS points.", anchor: "" }).layout, null, "two numbers are a line, not one number");
assert.equal(shapeOf({ kind: "Managed platform", onImage: "A managed platform.", anchor: "Real product screenshot, one detail." }).layout, "ui_crop");

// Rows a browser sends back are cut to size, and one without words is dropped.
assert.deepEqual(asBriefAds([{ ...brief.ads[0], extra: "x" }, { onImage: "" }, "no", { onImage: "  A   line  " }], 4).map((item) => item.onImage), ["Missed calls are costing you revenue", "A line"]);
assert.equal(asBriefAds([1, 2, 3].map(() => brief.ads[0]), 2).length, 2);

// The set: each ad is what its row says. A number and a customer's words keep their layout without anything on file for them.
const kit = coerceBrandKit({ name: "Acme", website: "https://acme.example", colors: [{ hex: "#ffffff", role: "background", surface: "light", textOn: "#111111" }, { hex: "#2f6bff", role: "accent", usage: "cta" }] })!;
const run: RunPlan = { brief: "", kit, formats: [formatById("meta-1-1")], references: [], given: brief.ads.slice(0, 3), count: 3 };
const plans = planAds(run);
assert.deepEqual(plans.map((item) => [item.layout, item.archetypeNo, item.places, Boolean(item.object)]), [["poster", 7, null, false], ["stat", 3, null, false], ["quote", 4, null, false]]);
console.log("brief ok");
