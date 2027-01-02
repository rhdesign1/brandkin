import assert from "node:assert/strict";

const storage = () => {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
};
const local = storage();
Object.assign(globalThis, { window: { location: { search: "" } }, localStorage: local, sessionStorage: storage() });

const slot = (id: string, run: string) => ({ id, state: "ready", phase: "done", status: "", headline: "", body: "", cta: "", width: 1080, height: 1080, variant: { id, generationId: run, format: { width: 1080, height: 1080 } } });
const now = Date.now();
const hour = 3_600_000;
// "c" ran first, but an earlier click had stamped it as the newest.
local.setItem("adkin.recents", JSON.stringify([
  { id: "c", title: "C", at: now, slots: [slot("c1", "rc")], chat: [] },
  { id: "a", title: "A", at: now - hour, slots: [slot("a1", "ra")], chat: [] },
  { id: "b", title: "B", at: now - 2 * hour, slots: [slot("b1", "rb")], chat: [] },
]));

async function main() {
  const store = await import("@/lib/generate/canvas-store");
  const order = () => store.recentSets().map((item) => item.id).join("");
  const history = [["ra", 1], ["rb", 2], ["rc", 3]].map(([generationId, ago]) => ({ generationId: String(generationId), title: "", at: now - Number(ago) * hour, variants: [] }));
  store.addHistory(history);
  assert.equal(order(), "abc");

  // Opening sets, in any order and more than once, leaves the list as it is.
  for (const id of ["b", "c", "a", "c", "b"]) {
    store.openSession(id);
    store.setEditing(null);
    assert.equal(order(), "abc");
  }

  // A new ad in an opened set moves it up.
  store.openSession("c");
  const [pending] = store.beginRun(1);
  assert.equal(order(), "abc");
  store.applyBuild(pending, { phase: "done", status: "", variant: slot("x", "rd").variant } as never);
  assert.equal(order(), "cab");
  console.log("recents ok");
  process.exit(0);
}
void main();
