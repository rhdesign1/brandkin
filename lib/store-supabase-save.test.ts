import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
delete process.env.DATABASE_URL;

const calls: { url: string; method: string; body: unknown }[] = [];
let patchRows: { id: string }[] = [];
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = init?.method ?? "GET";
  calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
  let payload: unknown = [];
  if (url.includes("/advertisers")) payload = [{ id: 7 }];
  else if (method === "PATCH") payload = patchRows;
  return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

async function main() {
  const { loadAds, saveAd, StoreError } = await import("./store");
  const { ads, mode } = await loadAds();
  assert.equal(mode, "supabase");
  const ad = ads[0];
  assert.ok(ad, "seed has an ad");

  patchRows = [{ id: ad.id }];
  calls.length = 0;
  const saved = await saveAd({ id: ad.id, notes: "checked in test" }, false);
  assert.equal(saved.notes, "checked in test");
  const patch = calls.find((call) => call.method === "PATCH");
  assert.ok(patch, "ads row is patched");
  assert.ok(patch.url.includes(`ads?id=eq.${encodeURIComponent(ad.id)}`));
  const body = patch.body as Record<string, unknown>;
  assert.equal(body.notes, "checked in test");
  assert.equal(body.advertiser_id, 7);
  assert.equal(body.id, undefined);

  patchRows = [];
  await assert.rejects(saveAd({ id: ad.id, notes: "missing" }, false), (error: unknown) => error instanceof StoreError && error.status === 404);
  console.log("supabase save ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
