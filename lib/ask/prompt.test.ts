import assert from "node:assert/strict";
import { coerceBrandKit } from "@/lib/generate/types";
import type { RadarAd } from "@/lib/radar/types";
import type { Ad } from "@/lib/types";
import { askPrompt, cleanBrief, competitorCandidates, libraryCandidates, mockAnswer, readAnswer, wantsCopy } from "./prompt";

const ad = (id: string, company: string, more: Partial<Ad> = {}) => ({ id, company, platform: "linkedin", format: "single_image", archetypeNo: 1, hook: `${company} headline`, ocrText: null, introText: null, industry: null, visualDescription: null, visualElements: null, hookType: null, layout: null, cta: null, runDays: null, qualityScore: 3, storageKey: `${id}.png`, width: 1080, height: 1080, personaTags: [], proofTags: [], visualTags: [], colorTags: [], toneTags: [], qualityFlags: [], paletteHex: [], ...more }) as unknown as Ad;
const radarAd = (id: string, competitorId: string, company: string) => ({ id, competitorId, company, platform: "meta", format: "single_image", headline: `${company} says 40 % faster`, introText: null, cta: null, mediaUrl: null, storageKey: null, runDays: 30, isActive: true, impressions: null, firstSeen: "2026-10-01", lastSeen: "2026-12-20" }) as unknown as RadarAd;

// Asking for words is told apart from asking about ads, in both languages Adkin hears most.
for (const text of ["Write five headlines for support leads", "Napiš mi pět nadpisů", "Can you shorten this headline?", "Vymysli reklamu na nový produkt"]) assert.ok(wantsCopy(text), text);
for (const text of ["Which ads here would work for Cue?", "What do my competitors advertise now?", "Co teď dělá konkurence?"]) assert.ok(!wantsCopy(text), text);

// One advertiser does not fill the list, an attached ad always gets in, and a company in the question comes first.
const library = [...Array.from({ length: 12 }, (_, index) => ad(`loud${index}`, "Loud", { qualityScore: 5 })), ad("quiet", "Quiet", { qualityScore: 1 }), ad("gong", "Gong", { qualityScore: 1 })];
const plain = libraryCandidates(library, { question: "Which ads would work?", kit: null, attached: [] });
assert.equal(plain.filter((item) => item.company === "Loud").length, 2);
assert.equal(plain.length, 4);
assert.equal(libraryCandidates(library, { question: "Show me ads", kit: null, attached: ["quiet"] })[0].id, "quiet");
assert.equal(libraryCandidates(library, { question: "What does Gong do well?", kit: null, attached: [] })[0].id, "gong");
assert.equal(libraryCandidates(library, { question: "What does Loud do well?", kit: null, attached: [] }).filter((item) => item.company === "Loud").length, 8);

// Every competitor is heard before one of them gets more room.
const radar = competitorCandidates([...Array.from({ length: 30 }, (_, index) => radarAd(`a${index}`, "a", "Intercom")), radarAd("z", "b", "Zendesk")], { question: "What do they advertise?", attached: [] });
assert.equal(radar.length, 18);
assert.ok(radar.some((item) => item.company === "Zendesk"));
assert.equal(radar[0].id.startsWith("radar-"), true);

// A request for copy sees other ads' structure only: no names, words or numbers of theirs.
const kit = coerceBrandKit({ name: "Cue", headlines: ["Support that answers"], colors: ["#4c3df5"] });
const input = { question: "Write five headlines", history: [{ role: "adkin" as const, text: "These two.", ads: ["gong"], vote: "down" as const }], kit, library: plain, librarySize: 14, competitors: [{ name: "Intercom", ads: 30 }], competitorAds: radar, attached: ["quiet"], make: true };
const forCopy = askPrompt({ ...input, copy: true });
assert.ok(!/Loud|Gong|Quiet|40 %/.test(forCopy));
assert.match(forCopy, /not helpful/);
const forAnswer = askPrompt({ ...input, copy: false });
assert.match(forAnswer, /Gong headline/);
assert.match(forAnswer, /40 % faster/);
assert.match(forAnswer, /attached ad L\d/);

// Only ads from the prompt come through, each once, and refs and markdown stay out of the text.
const answer = readAnswer('```json\n{"title":"Ads for Cue","text":"**Two** fit best (L1, C2).\\n* One\\n* Two","ads":[{"ref":"L1","why":"Clear claim"},{"ref":"L1","why":"again"},{"ref":"L99","why":"made up"},{"ref":"C2","why":"Long run"}],"after":"","make":true}\n```', [...plain, ...radar]);
assert.equal(answer?.text, "Two fit best.\n- One\n- Two");
assert.deepEqual(answer?.ads.map((item) => item.ref), ["L1", "C2"]);
assert.equal(answer?.make, true);
assert.equal(readAnswer('{"text":"No ads here.","ads":[],"make":true}', plain)?.make, false);
assert.equal(readAnswer("Just a sentence.", plain)?.text, "Just a sentence.");
assert.equal(readAnswer('{"text": "cut off', plain), null);
assert.equal(readAnswer('{"text":""}', plain), null);
assert.equal(readAnswer(mockAnswer("Which ads?", kit, plain, radar), [...plain, ...radar])?.ads.length, 3);

// Asked for ads, the answer says what to make: only known ads to build on, and no other company's name or number in the brief.
const planned = readAnswer('{"text":"Making four.","run":{"brief":"Ads on the free trial for support leads.","refs":["L1","L99"],"like":2,"change":true},"ads":[{"ref":"L1","why":""}],"make":true}', plain);
assert.deepEqual(planned?.run, { brief: "Ads on the free trial for support leads.", from: [plain[0].id], like: 2, type: null, change: true });
assert.equal(planned?.make, false);
assert.equal(readAnswer('{"text":"Which one?","run":null}', plain)?.run, null);
assert.equal(readAnswer('{"text":"Hm.","run":{"brief":"  "}}', plain)?.run, null);
const clean = (brief: string) => cleanBrief(brief, { companies: ["Gong", "Loud", "Cue"], kit, said: ["Ads for our 14-day trial"] });
assert.equal(clean("Cue answers support for you. Do it as Gong does. Try it free for 14 days. Close 40 % faster."), "Cue answers support for you. Try it free for 14 days.");
assert.equal(clean("Like Gong."), "");
assert.match(askPrompt({ ...input, copy: false, make: false }), /Making ads here: off/);

console.log("ask ok");
