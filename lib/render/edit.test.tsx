import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { formatById, type GeneratedVariant } from "@/lib/generate/types";
import { Ad } from "@/lib/render/ad";
import { adSpec, designOf, type AdExtras, type AdMedia } from "@/lib/render/design";
import { canDraw, editDiff, editFields, editGroups, inLayout, layoutsFor, settled, withField, withLine, withParams } from "@/lib/render/edit";
import { defaultParams, FAMILY_IDS, type FamilyId } from "@/lib/render/families";

const extras: Partial<Record<FamilyId, AdExtras>> = {
  photo_card: { note: { title: "Booked", detail: "Reply sent" } },
  stat: { stat: { figure: "208", label: "sites run on Cue", source: "cuedesk.com" } },
  quote: { quote: { name: "Steve", role: "Manager", company: "Vertu" } },
  before_after: { before: { label: "Before", lines: ["Five inboxes", "Nobody owns it"] }, after: { label: "After", lines: ["One list", "One owner"] } },
  comparison: { table: { us: "Cue", them: "Tools", rows: [{ label: "WhatsApp", us: "Yes", them: "No" }, { label: "Bills", us: "One", them: "Five" }] } },
  checklist: { items: ["Phone calls", "Email", "WhatsApp"] },
  grid: { details: [{ title: "Inbox", detail: "Every channel" }, { title: "Agents", detail: "Routine questions" }] },
  announcement: { eyebrow: "New", event: { title: "", when: "12 May", where: "Online" } },
  cover: { eyebrow: "Guide", event: { title: "WhatsApp guide", when: "2026", where: "" } },
  chat: { messages: [{ from: "them", name: "Anna", text: "This week?" }, { from: "us", name: "Desk", text: "Thursday at 9." }] },
  post: { post: { name: "Dana Reyes", role: "Head of Service" } },
};
const picture = "https://example.com/a.png";
const media: Partial<Record<FamilyId, AdMedia>> = { ui_crop: { screen: { src: picture, width: 1600, height: 1000, focus: null } }, lockup: { partner: picture }, logo_wall: { customers: [picture, `${picture}?2`, `${picture}?3`] } };
const adOf = (family: FamilyId, more: Partial<GeneratedVariant> = {}): GeneratedVariant => ({
  id: "a", hook: "", archetypeNo: 1, archetype: "", format: formatById("li-1-1"), headline: "One inbox beats five", body: "Every channel in one list.", cta: "Book a demo",
  colors: { bg: "#ffffff", fg: "#111111", accent: "#4c3df5" }, imagePrompt: "", imageUrl: ["photo_overlay", "photo_card", "split", "stack"].includes(family) ? picture : null, providers: { copy: "", image: "" } as GeneratedVariant["providers"],
  design: { family, params: defaultParams(family), extras: extras[family] ?? {}, media: media[family] ?? {} }, ...more,
});
const zones = (variant: GeneratedVariant) => new Set([...renderToStaticMarkup(<Ad spec={adSpec(variant, null)} width={1080} height={1080} />).matchAll(/data-zone="([^"]+)"/g)].map((match) => match[1]));

// Every text drawn has a field, and every field with a text is drawn.
for (const family of FAMILY_IDS) {
  const variant = adOf(family);
  const fields = editFields(variant);
  const drawn = zones(variant);
  assert.equal(new Set(fields.map((item) => item.id)).size, fields.length, family);
  for (const zone of drawn) assert.ok(fields.some((item) => item.id === zone), `${family}: ${zone} has no field`);
  // The role and the company share a line under a quote.
  for (const item of fields) if (item.value && item.id !== "quote.company") assert.ok(drawn.has(item.id), `${family}: ${item.id} is not drawn`);
  // A change shows on the ad.
  for (const item of fields) {
    const next = { ...variant, ...withField(variant, item.id, "Zebra") };
    assert.match(renderToStaticMarkup(<Ad spec={adSpec(next, null)} width={1080} height={1080} />), /Zebra/, `${family}: ${item.id}`);
    if (family !== "quote" || item.id !== "headline") assert.deepEqual(Object.keys(editDiff(variant, next) ?? {}), [item.id], `${family}: ${item.id}`);
  }
}

const edited = (variant: GeneratedVariant, id: string, value: string) => ({ ...variant, ...withField(variant, id, value) });
// An emptied row goes; the last two stay, because the layout needs them.
const list = adOf("checklist");
const shorter = edited(list, "items.1", " ");
assert.deepEqual(designOf({ ...shorter, ...settled(shorter, "items.1", "Email") }).extras.items, ["Phone calls", "WhatsApp"]);
const grid = edited(adOf("grid"), "details.0.title", "");
assert.equal(designOf({ ...grid, ...settled(grid, "details.0.title", "Inbox") }).extras.details?.[0].title, "Inbox");
assert.equal(settled(adOf("grid"), "details.0.title", "Inbox"), null);
assert.equal(settled(edited(adOf("announcement"), "eyebrow", ""), "eyebrow", "New")?.design?.extras.eyebrow, undefined);
const blank = edited(adOf("headline"), "headline", "  ");
assert.equal({ ...blank, ...settled(blank, "headline", "One inbox beats five") }.headline, "One inbox beats five");
// A changed quote is not the customer's any more; a changed number is not the verified one.
assert.equal(designOf(edited(adOf("quote"), "headline", "Other words")).extras.quote, undefined);
const proven = adOf("stat");
proven.design!.proofs = ["p1"];
assert.equal(designOf(edited(proven, "stat.figure", "300")).proofs, undefined);
assert.deepEqual(designOf(edited(proven, "stat.label", "sites")).proofs, ["p1"]);
const lines = { ...adOf("headline"), lines: ["Another line", "A third"] };
assert.deepEqual([withLine(lines, "A third").headline, withLine(lines, "A third").lines], ["A third", ["Another line", "One inbox beats five"]]);

// Only layouts that can hold what the ad has.
assert.deepEqual(layoutsFor(adOf("headline")), ["headline", "poster"]);
assert.ok(layoutsFor(adOf("split")).includes("photo_overlay"));
assert.ok(layoutsFor(adOf("checklist")).includes("grid"));
assert.deepEqual([canDraw("headline", adOf("stat")), canDraw("headline", adOf("quote")), canDraw("stat", adOf("headline")), canDraw("photo_overlay", adOf("headline"))], [false, false, false, false]);
const other = { ...adOf("headline"), ...withParams(adOf("headline"), { ground: "dark" }) };
assert.deepEqual([designOf({ ...other, ...inLayout(other, "poster") }).family, designOf({ ...other, ...inLayout(other, "poster") }).params.ground], ["poster", "dark"]);
assert.equal(editDiff(other, other), null);
assert.deepEqual(Object.keys(editDiff(adOf("headline"), other)!), ["ground"]);
assert.equal(editGroups(adOf("before_after")).length, 3);

{
  // An ad that follows a read ad is drawn in that ad's places: the same texts, the same names for them, another structure.
  const places = { ratio: 1, zones: [
    { role: "photo" as const, box: { x: 0, y: 0.45, w: 1, h: 0.55 }, z: 0, align: "center" as const, tone: "bg" as const, size: 0, heavy: false, upper: false },
    { role: "headline" as const, box: { x: 0.08, y: 0.08, w: 0.84, h: 0.2 }, z: 1, align: "center" as const, tone: "fg" as const, size: 0.05, heavy: true, upper: false },
    { role: "logo" as const, box: { x: 0.06, y: 0.9, w: 0.2, h: 0.04 }, z: 2, align: "left" as const, tone: "fg" as const, size: 0, heavy: false, upper: false },
  ] };
  const plain = adOf("stack");
  const placed = { ...plain, design: { ...designOf(plain), layout: places } };
  const html = (variant: GeneratedVariant, width = 1080, height = 1080) => renderToStaticMarkup(<Ad spec={adSpec(variant, null)} width={width} height={height} />);
  assert.match(html(placed), /data-drawn="zones"/);
  assert.match(html(plain), /data-drawn="family"/);
  assert.deepEqual([...zones(placed)].sort(), [...zones(plain)].sort());
  // A far taller size is drawn as the family: shares of a square say nothing about a story.
  assert.match(html(placed, 1080, 1920), /data-drawn="family"/);
  // A layout or an alignment the person chooses themselves ends the followed ad's places; a ground does not.
  assert.equal(inLayout(placed, "split").design?.layout, undefined);
  assert.equal(withParams(placed, { align: "center" }).design?.layout, undefined);
  assert.ok(withParams(placed, { ground: "dark" }).design?.layout);
}

console.log("edit ok");
