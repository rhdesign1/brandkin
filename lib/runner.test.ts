import assert from "node:assert/strict";
import { RUNNER_HEADER, runnerPath, runnerUser } from "./runner";
(async () => {
  const head = (value?: string) => new Headers(value ? { [RUNNER_HEADER]: value } : {});
  delete process.env.RUNNER_TOKEN; delete process.env.RUNNER_USER_ID;
  assert.equal(await runnerUser(head("x".repeat(64))), null);
  process.env.RUNNER_TOKEN = "a".repeat(64);
  assert.equal(await runnerUser(head("a".repeat(64))), null, "no account, no access");
  process.env.RUNNER_USER_ID = "user_1";
  assert.equal(await runnerUser(head("a".repeat(64))), "user_1");
  assert.equal(await runnerUser(head("a".repeat(63) + "b")), null);
  assert.equal(await runnerUser(head()), null);
  process.env.RUNNER_TOKEN = "short";
  assert.equal(await runnerUser(head("short")), null, "a short secret is no secret");
  assert.ok(runnerPath("/api/admin/evaluate") && runnerPath("/api/admin/blueprints") && runnerPath("/api/runner/file"));
  assert.ok(!runnerPath("/api/admin/evaluate/x") && !runnerPath("/api/admin") && !runnerPath("/api/generate/stream") && !runnerPath("/api/runnerx") && !runnerPath("/evaluate"));
  console.log("runner ok");
})();
