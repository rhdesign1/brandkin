import assert from "node:assert/strict";
import { FIXTURE_AD, FIXTURE_SIZE, rawBlueprint } from "@/lib/blueprint/fixture";
import { readBlueprint, type Blueprint } from "@/lib/blueprint/shape";
import { arrange, asLayout, calmPart, layoutOf, near, pictureZone, showsPicture, type Canvas, type Content } from "./layout";

const read = (change: Record<string, unknown> = {}): Blueprint => {
  const { blueprint, problem } = readBlueprint(rawBlueprint(change), FIXTURE_SIZE, FIXTURE_AD);
  assert.ok(blueprint, problem ?? "");
  return blueprint;
};
const canvas: Canvas = { w: 1080, h: 1350, u: 10.8, pad: { top: 69, right: 69, bottom: 69, left: 69 } };
const content = (more: Partial<Content> = {}): Content => ({
  family: "stack", headline: true, body: true, cta: true, eyebrow: false, stat: false, source: false, byline: false, note: false, event: false, picture: true, chart: false, screen: false, person: false,
  chars: { headline: 48, body: 90, label: 0 }, ...more,
});
const zone = (id: string, role: string, box: [number, number, number, number], type: unknown = null, align = "left") => ({ id, role, left: box[0], top: box[1], right: box[2], bottom: box[3], z: 1, align, anchor: "top", colorRole: "fg", type });
const text = (capHeight: number, lines = 2) => ({ capHeight, weight: "bold", case: "as_typed", lines, tracking: "tight" });

// The followed ad: logo, a headline of two lines, a short text, and a photo across the lower half.
const layout = layoutOf(read(), "stack");
assert.ok(layout);
assert.equal(layout.ratio, 0.8);
assert.deepEqual(layout.zones.map((item) => item.role), ["logo", "headline", "body", "photo"]);
// What a family's content is, its zones cannot hold: a table stays a table. A number needs a place for a number.
assert.equal(layoutOf(read(), "comparison"), null);
assert.equal(layoutOf(read(), "stat"), null);
assert.equal(layoutOf(null, "stack"), null);

// Shares of a canvas hold on a canvas of nearly the same shape, and not on a far wider one. A story counts by the part the
// app leaves uncovered, which is nearly a 4:5 ad.
assert.equal(near(layout, 1080, 1350), true);
assert.equal(near(layout, 1080, 1080), true);
assert.equal(near(layout, 1080, 1920), true);
assert.equal(near(layout, 1200, 1000), false);
assert.equal(near(layout, 1200, 628), false);
assert.equal(near({ ...layout, ratio: 0.5625 }, 1080, 1080), true);

{
  // On a story the places come down into the part the app leaves uncovered; the photo still runs to the foot.
  const story = arrange(layout, content(), { w: 1080, h: 1920, u: 11.66, pad: { top: 269, right: 75, bottom: 384, left: 75 } });
  assert.ok(story);
  assert.ok(story.groups[0].room.y >= 269 && story.groups[0].room.y < 480, String(story.groups[0].room.y));
  assert.deepEqual([Math.round(story.shots[0].box.y), Math.round(story.shots[0].box.y + story.shots[0].box.h)], [Math.round((0.14 + 0.48 * 0.66) * 1920), 1920]);
  // The middle of a story fills a 4:5 ad from top to bottom.
  const tall = { ratio: 0.5625, zones: [{ ...layout.zones[1], box: { x: 0.1, y: 0.2, w: 0.8, h: 0.1 } }, { ...layout.zones[3], box: { x: 0, y: 0.45, w: 1, h: 0.55 } }] };
  const flat = arrange(tall, content(), canvas);
  assert.ok(flat);
  assert.equal(Math.round(flat.groups[0].room.y), Math.round(((0.2 - 0.14) / 0.66) * 1350));
}

{
  const plan = arrange(layout, content(), canvas);
  assert.ok(plan);
  // The photo stands where the followed ad has it, edge to edge.
  assert.deepEqual(plan.shots.map((shot) => [shot.kind, Math.round(shot.box.y), Math.round(shot.box.w), shot.bleed]), [["picture", 648, 1080, true]]);
  // Headline and text stand under one another. The button, which that ad has no place for, follows them.
  assert.equal(plan.groups.length, 1);
  const [group] = plan.groups;
  assert.deepEqual(group.parts.map((part) => part.kind), ["headline", "body", "cta"]);
  assert.equal(group.anchor, "top");
  assert.equal(Math.round(group.room.y), 173);
  // The group has all the room down to the photo and no more, so a longer line still has its place.
  assert.ok(group.room.y + group.room.h < 648 && group.room.y + group.room.h > 600);
  // A line may run as wide as the ad lets it, never narrower than the followed ad set it.
  assert.ok(group.parts[0].width >= 0.84 * 1080 - 1 && group.parts[0].width <= 1080 - 2 * 69 + 1);
  // The size of the type comes from that ad's capital letters.
  assert.ok(group.parts[0].size > 90 && group.parts[0].size < 115, String(group.parts[0].size));
  assert.deepEqual(plan.marks.map((mark) => [mark.kind, mark.align, mark.under]), [["logo", "left", "ground"]]);
  assert.deepEqual(plan.scrims, []);
}

// Words that would have to be set too small to fit are not forced in: the ad is then drawn as its family.
assert.equal(arrange(layout, content({ chars: { headline: 420, body: 400, label: 0 } }), canvas), null);
// A layout made for a picture is not used without one.
assert.equal(arrange(layoutOf(read(), "stack")!, content({ picture: false }), canvas), null);

{
  // Text set on a photo: the photo is darkened where the text stands, and the text knows what it stands on.
  const over = layoutOf(read({ zones: [zone("a", "photo", [0, 0, 1000, 1250]), zone("b", "logo", [60, 60, 220, 100]), zone("c", "headline", [60, 900, 900, 1100], text(60)), zone("d", "cta", [60, 1130, 300, 1190], text(20, 1))] }), "photo_overlay");
  assert.ok(over);
  assert.equal(calmPart(over), "bottom");
  assert.equal(pictureZone(over)?.role, "photo");
  const plan = arrange(over, content({ family: "photo_overlay", body: false }), canvas);
  assert.ok(plan);
  assert.deepEqual(plan.groups.map((group) => [group.under, group.anchor, group.parts.map((part) => part.kind).join(" ")]), [["photo", "bottom", "headline cta"]]);
  assert.deepEqual(plan.scrims.map((scrim) => scrim.side).sort(), ["bottom", "top"]);
  assert.equal(plan.marks[0].under, "photo");
}

{
  // A button drawn as a bar across the ad keeps its place and gets a button's size. On its own it is placed, not flowed.
  const bar = layoutOf(read({ zones: [zone("a", "logo", [60, 60, 220, 100]), zone("b", "headline", [60, 160, 900, 420], text(70)), zone("c", "photo", [0, 500, 1000, 1000]), zone("d", "cta", [300, 1100, 1000, 1250], text(20, 1))] }), "stack");
  const plan = arrange(bar!, content({ body: false }), canvas);
  assert.ok(plan);
  const button = plan.marks.find((mark) => mark.kind === "cta");
  assert.ok(button && button.box.w <= 0.34 * 1080 + 1 && button.box.y + button.box.h <= 1350 - 69 + 1);
}

{
  // A number, what it measures and where it is from. The source, which the followed ad does not show, is added: a number never stands without it.
  const number = layoutOf(read({ archetypeNo: 3, zones: [zone("a", "logo", [60, 60, 220, 100]), zone("b", "stat", [60, 300, 600, 560], text(190, 1)), zone("c", "stat_label", [60, 600, 560, 700], text(30)), zone("d", "cta", [60, 1100, 300, 1170], text(20, 1))] }), "stat");
  assert.ok(number);
  const plan = arrange(number, content({ family: "stat", stat: true, source: true, body: false, picture: false, chars: { headline: 40, body: 0, label: 30 } }), canvas);
  assert.ok(plan);
  assert.deepEqual(plan.groups[0].parts.map((part) => part.kind), ["stat", "label", "minor", "source"]);
  assert.ok(plan.groups[0].parts[0].size >= 20 * 10.8);
}

{
  // A customer's words never stand beside a made photo: it would pass for the person. The brand's own screen takes the largest place for a picture.
  const withPhoto = layoutOf(read({ zones: [zone("a", "photo", [60, 40, 940, 500]), zone("b", "headline", [60, 620, 900, 820], text(50)), zone("c", "ui_shot", [600, 900, 940, 1150]), zone("d", "logo", [60, 1160, 240, 1200])] }), "quote");
  assert.ok(withPhoto);
  const words = arrange(withPhoto, content({ family: "quote", byline: true, body: false, cta: false, picture: false }), canvas);
  assert.deepEqual(words?.shots, []);
  assert.equal(showsPicture(withPhoto, { family: "quote", headline: "It just works.", body: "", cta: "", extras: { quote: { name: "Jana", role: "", company: "Acme" } }, media: {}, picture: true }, { width: 1080, height: 1350 }), false);
  const screen = arrange(withPhoto, content({ family: "ui_crop", screen: true, picture: false, body: false }), canvas);
  assert.deepEqual(screen?.shots.map((shot) => [shot.kind, Math.round(shot.box.y)]), [["screen", 0]]);
}

// A layout kept with an ad comes back as it was; anything else is no layout.
assert.deepEqual(asLayout(JSON.parse(JSON.stringify(layout))), layout);
assert.equal(asLayout({ ratio: 1, zones: [{ role: "logo", box: { x: 0, y: 0, w: 0.2, h: 0.1 } }] }), null);
assert.equal(asLayout(null), null);


{
  // No room under the line for a button the followed ad does not have: it takes a free corner at the foot, away from the logo.
  const tight = layoutOf(read({ zones: [zone("a", "headline", [60, 80, 940, 260], text(60)), zone("b", "photo", [0, 300, 1000, 1000]), zone("c", "logo", [60, 1150, 260, 1200])] }), "stack");
  const plan = arrange(tight!, content({ body: false, chars: { headline: 60, body: 0, label: 0 } }), canvas);
  assert.ok(plan);
  assert.deepEqual(plan.groups[0].parts.map((part) => part.kind), ["headline"]);
  assert.deepEqual(plan.marks.map((mark) => [mark.kind, mark.align]), [["logo", "left"], ["cta", "right"]]);
}
console.log("layout ok");
