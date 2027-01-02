import assert from "node:assert/strict";
import { faceFits, familyNames, fontUrls } from "@/lib/generate/font-face";

assert.deepEqual(familyNames(`"Inter Display", Inter, ui-sans-serif, 'Foo, Bar'`), ["inter display", "inter", "ui-sans-serif", "foo, bar"]);
assert.deepEqual(familyNames(""), []);

assert.deepEqual(fontUrls(`url("a.woff") format("woff"), url(https://x.com/b.woff2) format("woff2")`), ["https://x.com/b.woff2", "a.woff"]);
assert.deepEqual(fontUrls(`local("Saans")`), []);

const latin = "U+0000-00FF, U+0131, U+2000-206F";
const extended = "U+0100-02BA, U+1E00-1E9F";
const greek = "U+0370-0377, U+3??";
assert.ok(faceFits({ weight: 600, text: "Book a demo" }, { weight: "100 900", unicodeRange: latin }));
assert.ok(!faceFits({ weight: 600, text: "Book a demo" }, { weight: "100 900", unicodeRange: extended }));
assert.ok(faceFits({ weight: 600, text: "Žluťoučký" }, { weight: "100 900", unicodeRange: extended }), "Czech letters need the extended file");
assert.ok(faceFits({ weight: 400, text: "Ω" }, { weight: "400", unicodeRange: greek }));
assert.ok(faceFits({ weight: 600, text: "a" }, { weight: "normal", unicodeRange: "" }), "a near weight is drawn from the one there is");
assert.ok(!faceFits({ weight: 800, text: "a" }, { weight: "400", unicodeRange: "" }));

console.log("font-face: ok");
