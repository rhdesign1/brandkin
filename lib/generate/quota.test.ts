import assert from "node:assert/strict";
import { dailyLimit, quotaSnapshot, takeRun } from "./quota";

async function main() {
  assert.deepEqual([dailyLimit("trial"), dailyLimit("pro"), dailyLimit("admin")], [0, 8, 40]);
  const day = "2026-12-07";
  assert.equal((await takeRun("user-quota", "pro", day)).ok, true);
  assert.equal((await quotaSnapshot("user-quota", "pro", day)).used, 1);
  for (let i = 0; i < 7; i += 1) assert.equal((await takeRun("user-quota", "pro", day)).ok, true);
  assert.deepEqual(await takeRun("user-quota", "pro", day), { ok: false, used: 8, limit: 8 });
  assert.equal((await takeRun("user-quota", "trial", day)).ok, false);

  // With the database: its count is the one that holds, on every server.
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://quota.test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  const real = globalThis.fetch;
  const calls: string[] = [];
  let answer: () => Response = () => Response.json(3);
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    calls.push(`${new URL(String(url)).pathname} ${init?.body ?? ""}`);
    return answer();
  }) as typeof fetch;
  try {
    assert.deepEqual(await takeRun("db-user", "pro", day), { ok: true, used: 3, limit: 8 });
    assert.match(calls[0], /rpc\/take_generation_run .*"for_user":"db-user".*"for_day":"2026-12-07".*"most":8/);
    answer = () => Response.json(null);
    assert.equal((await takeRun("db-user", "pro", day)).ok, false);
    answer = () => Response.json([{ used: 5 }]);
    assert.equal((await quotaSnapshot("db-user", "pro", day)).used, 5);
    // The table is not there yet: this server goes on from what it knew.
    answer = () => new Response("missing", { status: 404 });
    assert.equal((await takeRun("db-user", "pro", day)).used, 4);
    assert.equal((await quotaSnapshot("db-user", "pro", day)).used, 4);
  } finally {
    globalThis.fetch = real;
  }
  console.log("quota ok");
}

void main();
