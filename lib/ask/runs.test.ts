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

type Sent = { brief: string; structure?: { adId: string }; direction?: string; from?: string[]; hook?: { hook: string } };
const sent: Sent[] = [];
let release: () => void = () => undefined;
let hold = false;
let fail = false;
const variant = (index: number) => ({ id: `v${index}`, generationId: `g${sent.length}`, headline: `Run ${sent.length} ad ${index + 1}`, body: "", cta: "", archetypeNo: 1, archetype: "Outcome scene", format: { width: 1080, height: 1080 }, providers: { copy: "gemini", image: "none", critic: "none" } });

Object.assign(globalThis, {
  fetch: async (url: string, init?: { body?: string }) => {
    if (url === "/api/ask") return Response.json({ title: "Shorter", text: "Shorter lines, coming up.", ads: [], after: "", make: false, run: { brief: "Ads on the trial with short headlines.", from: [], like: null, change: true } });
    assert.equal(url, "/api/generate/stream");
    sent.push(JSON.parse(init?.body ?? "{}") as Sent);
    if (fail) return Response.json({ error: "You have used all 5 runs for today. You can make more ads tomorrow." }, { status: 429 });
    if (hold) await new Promise<void>((resolve) => { release = resolve; });
    const lines = [{ references: [{ id: "a", company: "Attio", thumb: "" }] }, ...[0, 1, 2, 3].flatMap((index) => [{ index, phase: "headline", status: "", headline: "x" }, { index, phase: "done", status: "", variant: variant(index) }])];
    return new Response(lines.map((line) => JSON.stringify(line)).join("\n"));
  },
});

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));
const ad = { id: "lib1", company: "Attio", storageKey: "a.png", archetypeNo: 3, hookType: "stat", layout: "poster_type", visualElements: null, visualDescription: null };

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
  assert.equal(sent[0].structure?.adId, "lib1");
  assert.equal(last().ads.length, 4);
  // Nothing the person reads carries a raw label from the library.
  assert.ok(!/poster_type|stat/.test(last().note + chat().title));
  const first = last().set;
  assert.equal(canvas.recentSets()[0].title, "Remix of the Attio ad");

  // Words about the ads just made change them in the same set.
  runs.send("more like 2");
  await wait();
  assert.equal(sent[1].hook?.hook, "Run 1 ad 2");
  assert.equal(last().set, first);
  runs.send("bolder");
  await wait();
  assert.equal(sent[2].direction, "bolder");
  assert.equal(canvas.recentSets().find((item) => item.id === first)?.slots.length, 12);

  // Anything less plain is read by the model, and its answer starts the run.
  runs.send("shorter headlines, please");
  await wait();
  assert.equal(sent[3].brief, "Ads on the trial with short headlines.");
  assert.equal(last().set, first);

  // One run at a time: the next waits in line, and the first goes on while another set is open.
  hold = true;
  runs.send("Make four ads for agencies");
  await wait(20);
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
  const sets = canvas.recentSets().length;
  runs.send("Make ads for banks");
  await wait();
  assert.equal(last().state, "failed");
  assert.match(last().text, /all 5 runs/);
  assert.equal(canvas.recentSets().length, sets);
  fail = false;
  runs.runAgain(chat().id, last().id);
  await wait();
  assert.equal(last().state, "done");

  // Opening a set brings its chat back.
  store.newChat();
  store.openChatOf(first ?? "");
  assert.equal(store.load().current, chat().id);
  console.log("runs ok");
  process.exit(0);
}
void main();
