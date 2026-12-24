import assert from "node:assert/strict";

const storage = () => {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
};
const local = storage();
const place = { search: "", pathname: "/" };
Object.assign(globalThis, {
  window: { location: place, matchMedia: () => ({ matches: true }), dispatchEvent: () => true, history: { replaceState: () => undefined } },
  localStorage: local,
  sessionStorage: storage(),
});

type Sent = { brief: string; direction?: string; from?: string[]; tightness?: string; layouts?: string[]; messages?: string[]; formatIds?: string[]; request?: { archetypeNo?: number } };
const sent: Sent[] = [];
let release: () => void = () => undefined;
let hold = false;
let fail = false;
let none = false;
/** What the check says about each ad of the run, by its place. */
let verdicts: { passed: boolean; safe?: boolean; score?: number; fonts?: string[] }[] = [];
const variant = (index: number) => ({ id: `v${index}`, generationId: `g${sent.length}`, headline: `Run ${sent.length} ad ${index + 1}`, body: "", cta: "", archetypeNo: 3, archetype: "Number with a source", layout: "poster", format: { width: 1080, height: 1080 }, basedOn: { id: "lib1", company: "Attio", thumb: "" }, providers: { copy: "gemini", image: "none" } });

Object.assign(globalThis, {
  fetch: async (url: string, init?: { body?: string }) => {
    if (url === "/api/ask") return Response.json({ title: "Shorter", text: "Shorter lines, coming up.", ads: [], after: "", make: false, run: { brief: "Ads on the trial with short headlines.", from: [], like: null, change: true } });
    if (url === "/api/generate/options") {
      const refs = ["o1", "o2", "o3", "o4", "o5"].map((id) => ({ id, company: id, thumb: "", layout: "Split" }));
      return none ? Response.json({ error: "no" }, { status: 500 }) : Response.json({ refs, gaps: [], left: 5 });
    }
    if (url === "/api/generate/check") {
      const { variant } = JSON.parse(init?.body ?? "{}") as { variant: { id: string; headline: string } };
      const verdict = verdicts[Number(variant.id.slice(-1))];
      if (!verdict) return Response.json({ error: "no" }, { status: 500 });
      return Response.json({ variant: { ...variant, headline: `${variant.headline}, checked` }, safe: true, score: null, missingFonts: verdict.fonts ?? [], ...verdict });
    }
    assert.equal(url, "/api/generate/stream");
    sent.push(JSON.parse(init?.body ?? "{}") as Sent);
    if (fail) return Response.json({ error: "You have used all 5 runs for today. You can make more ads tomorrow." }, { status: 429 });
    if (hold) await new Promise<void>((resolve) => { release = resolve; });
    const lines = [{ references: [{ id: "a", company: "Attio", thumb: "" }] }, ...[0, 1, 2, 3].flatMap((index) => [{ index, phase: "headline", status: "", headline: "x" }, { index, phase: "done", status: "", variant: variant(index) }])];
    return new Response(lines.map((line) => JSON.stringify(line)).join("\n"));
  },
});

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));
const ad = { id: "lib1", company: "Attio", storageKey: "a.png", archetypeNo: 3, hookType: "stat", layout: "poster_type", visualDescription: null };

async function main() {
  const store = await import("@/lib/ask/store");
  const runs = await import("@/lib/ask/runs");
  const canvas = await import("@/lib/generate/canvas-store");
  const chat = () => store.load().chats[0];
  const last = () => {
    const found = [...chat().messages].reverse().find((item) => item.role === "run");
    assert.ok(found?.role === "run");
    return found;
  };
  store.set({ make: true });

  // Without a brand the run waits for it, and saving the brand starts it.
  runs.remix(ad);
  assert.equal(store.load().open, true);
  assert.equal(last().state, "waiting");
  assert.equal(canvas.onboardingOpen(), true);
  assert.equal(sent.length, 0);
  local.setItem("brandkin.kit", JSON.stringify({ name: "Cue", colors: ["#4c3df5"] }));
  runs.brandSaved();
  await wait();
  assert.equal(last().state, "done");
  assert.deepEqual(sent[0].from, ["lib1"]);
  assert.equal(last().ads.length, 4);
  // Nothing the person reads carries a raw label from the library.
  assert.ok(!/poster_type|stat/.test(last().note + chat().title));
  const first = last().set;
  assert.equal(canvas.recentSets()[0].title, "Remix of the Attio ad");

  // Words about the ads just made change them in the same set.
  runs.send("more like 2");
  await wait();
  assert.deepEqual(sent[1].messages, ["Run 1 ad 2"]);
  // It stays on the ad and the layout the first run was built on.
  assert.deepEqual([sent[1].from, sent[1].layouts, sent[1].request?.archetypeNo], [["lib1"], ["poster"], 3]);
  assert.equal(last().set, first);
  runs.send("bolder");
  await wait();
  assert.equal(sent[2].direction, "bolder");
  assert.equal(sent[2].messages?.length, 4);
  assert.deepEqual(sent[2].from, ["lib1"]);
  assert.equal(canvas.recentSets().find((item) => item.id === first)?.slots.length, 12);

  // Anything less plain is read by the model, and its answer starts the run.
  runs.send("shorter headlines, please");
  await wait();
  assert.equal(sent[3].brief, "Ads on the trial with short headlines.");
  assert.equal(last().set, first);
  assert.deepEqual(sent[3].from, ["lib1"]);

  // One run at a time: the next waits in line, and the first goes on while another set is open.
  hold = true;
  // An order without a type or an ad to follow asks for the type first.
  runs.send("Make four ads for agencies");
  await wait(20);
  assert.equal(last().state, "type");
  assert.equal(sent.length, 4);
  runs.setRunSetup({ format: runs.ALL_FORMATS });
  runs.chooseType(chat().id, last().id, 2);
  await wait(20);
  // A type shows the ads it may build on; nothing is made until the person says so.
  assert.equal(last().state, "pick");
  assert.deepEqual(last().offer?.chosen, ["o1", "o2", "o3", "o4"]);
  assert.equal(sent.length, 4);
  runs.pickRef(chat().id, last().id, "o1");
  runs.pickRef(chat().id, last().id, "o5");
  runs.pickRef(chat().id, last().id, "o1");
  runs.pickTightness(chat().id, last().id, "looser");
  runs.makePicked(chat().id, last().id);
  await wait(20);
  assert.deepEqual(sent[4].from, ["o1", "o3", "o4", "o5"]);
  assert.equal(sent[4].tightness, "looser");
  assert.equal(sent[4].request?.archetypeNo, 2);
  assert.equal(sent[4].formatIds?.length, 4);
  const agencies = last();
  assert.equal(agencies.state, "building");
  assert.notEqual(agencies.set, first);
  runs.remix(ad);
  assert.equal(last().state, "queued");
  assert.ok(runs.isLive(last().id));
  canvas.openSession(first ?? "");
  assert.equal(canvas.canvasSlots().length, 16);
  hold = false;
  release();
  await wait(300);
  assert.equal(canvas.slotsById(agencies.ads).filter((slot) => slot.state === "ready").length, 4);
  assert.equal(canvas.recentSets().find((item) => item.id === agencies.set)?.title, "Make four ads for agencies");
  assert.equal(last().state, "done");
  assert.equal(sent.length, 6);
  assert.equal(store.load().running, false);

  // A run that brought nothing says why and leaves no empty set behind.
  fail = true;
  // Without an answer about what to build on, the server picks as before.
  none = true;
  const sets = canvas.recentSets().length;
  runs.send("Make comparison ads for banks");
  await wait();
  assert.equal(last().state, "failed");
  assert.match(last().text, /all 5 runs/);
  assert.equal(canvas.recentSets().length, sets);
  fail = false;
  runs.runAgain(chat().id, last().id);
  await wait();
  assert.equal(sent.at(-1)?.request?.archetypeNo, 6);
  assert.equal(last().state, "done");

  // Only what passes the check is shown, as the check left it, and the card says what is missing.
  verdicts = [{ passed: true, fonts: ["Satoshi"] }, { passed: false }, { passed: true }, { passed: true }];
  runs.remix(ad);
  await wait();
  assert.equal(last().ads.length, 3);
  assert.match(last().text, /^Three of four ads are ready\. The rest did not pass/);
  assert.deepEqual(last().fonts, ["Satoshi"]);
  assert.ok(canvas.slotsById(last().ads).every((slot) => slot.variant?.headline.endsWith("checked") && slot.variant.generationId));
  // When none passes, the best one without a fault is shown and named as that. One with a fault never is.
  verdicts = [{ passed: false, score: 3.2 }, { passed: false, safe: false, score: 5 }, { passed: false, score: 3.8 }, { passed: false }];
  runs.remix(ad);
  await wait();
  assert.equal(last().ads.length, 1);
  assert.match(canvas.slotsById(last().ads)[0].variant?.headline ?? "", /ad 3, checked/);
  assert.match(last().text, /best of them/);
  verdicts = [0, 1, 2, 3].map(() => ({ passed: false, safe: false }));
  runs.remix(ad);
  await wait();
  assert.equal(last().state, "failed");
  assert.match(last().text, /passed the check/);
  verdicts = [];

  // Opening a set brings its chat back.
  store.newChat();
  store.openChatOf(first ?? "");
  assert.equal(store.load().current, chat().id);
  console.log("runs ok");
  process.exit(0);
}
void main();
