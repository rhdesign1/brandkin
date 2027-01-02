import assert from "node:assert/strict";
import { iconPicture } from "./ad-icon-art";
import { adIcons, asAdIcons, iconTiles, iconsIn } from "./ad-icons";
import { setRule, withoutHeadline } from "./layouts";
import { cleanScene, framing, plainScene } from "./picture";
import { blankKitFields, coerceBrandKit } from "./types";

const kit = coerceBrandKit({
  ...blankKitFields(), name: "Cue", website: "https://cuedesk.com",
  business: { summary: "Cue brings WhatsApp, phone, email, web chat and Messenger into one customer service platform.", buyers: [{ name: "Heads of support", detail: "", share: null }], problem: "Teams reply from five inboxes." },
})!;
const plain = coerceBrandKit({ ...blankKitFields(), name: "Acme", website: "https://acme.com", business: { summary: "Acme plans shifts for hospitals." } })!;

// Named in the order the text names them.
assert.deepEqual(iconsIn(kit.business.summary), ["whatsapp", "phone", "email", "chat", "messenger"]);
assert.deepEqual(iconsIn("No slack in the plan, so zoom in on what matters"), []);
assert.deepEqual(iconsIn("The best teams chat"), []);

// The ad from the bug report: a number in the headline, the channels only in what the brand does.
assert.deepEqual(adIcons("196% higher response rates with Cue", "split", kit), ["whatsapp", "phone", "email", "chat", "messenger"]);
// A headline that names two shows those two, whatever the brand lists.
assert.deepEqual(adIcons("Why switch tabs between WhatsApp and email?", "split", kit), ["whatsapp", "email"]);
assert.deepEqual(adIcons("Why switch tabs between WhatsApp and email?", "photo_overlay", kit), []);
assert.deepEqual(adIcons("Every shift covered by Monday", "stack", kit), []);
assert.deepEqual(adIcons("Every shift covered by Monday", "split", plain), []);

// Every count has a place for each tile, inside the picture.
for (let count = 1; count <= 6; count += 1) {
  const tiles = iconTiles((["whatsapp", "phone", "email", "chat", "messenger", "sms"] as const).slice(0, count));
  assert.equal(tiles.length, count);
  assert.ok(tiles.every((tile) => tile.x > 10 && tile.x < 90 && tile.y > 20 && tile.y < 81));
}

// What storage returns is checked before it is drawn, and a color that is not a color never reaches the markup.
assert.deepEqual(asAdIcons(["email", "email", "toString", 4, "phone"]), ["email", "phone"]);
assert.deepEqual(asAdIcons("email"), []);
const drawn = iconPicture(["email"], { bg: "#ffffff", fg: "#111111", accent: '#fff"><script>' });
assert.ok(!/script/.test(drawn.markup + drawn.background));
assert.equal(iconPicture(["email"], { bg: "#ffffff", fg: "#101820", accent: "#fefefe" }).background, "#101820");

// The four ads of a set are about four things, and only one carries the number.
const set = ["stat", "photo_overlay", "poster", "split"] as const;
assert.equal(new Set(set.map((_, index) => setRule([...set], index))).size, 4);
assert.ok(!/leave numbers out/.test(setRule([...set], 0)));
assert.ok(/leave numbers out/.test(setRule([...set], 1)));
assert.equal(setRule(["split"], 0), "");

// The body does not start with the headline again.
assert.equal(withoutHeadline("196% higher response rates with Cue.\nBring every channel together.", "196% higher response rates with Cue"), "Bring every channel together.");
assert.equal(withoutHeadline("“We handle all five channels in Cue.” From £249 a month.", "We handle all five channels in Cue"), "From £249 a month.");
assert.equal(withoutHeadline("Bring every channel together.", "One inbox"), "Bring every channel together.");
assert.equal(withoutHeadline("One inbox.", "One inbox"), "One inbox.");

// A picture is of the buyer at work, and never carries the brand's name to be written in it.
assert.match(plainScene(kit), /Heads of support at work/);
assert.equal(cleanScene('"A support lead answers a ringing phone while Cue runs on a laptop. Rescue."', kit), "A support lead answers a ringing phone while the product runs on a laptop. Rescue.");
assert.equal(cleanScene("ok", kit), null);
assert.notEqual(framing("photo_overlay", { anchor: "bottom" }), framing("split", { anchor: "bottom" }));
// The calm part of a photo is where its words go.
assert.notEqual(framing("photo_overlay", { anchor: "top" }), framing("photo_overlay", { anchor: "bottom" }));

console.log("ad icons ok");
