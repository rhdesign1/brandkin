import assert from "node:assert/strict";
import { isSiteGateOpen, safeNextPath, siteGatePassword, siteGateToken, siteGateTokensMatch } from "./site-gate";

const previous = process.env.SITE_GATE_PASSWORD;

try {
  delete process.env.SITE_GATE_PASSWORD;
  assert.equal(siteGatePassword(), null);
  process.env.SITE_GATE_PASSWORD = "";
  assert.equal(siteGatePassword(), null);
  process.env.SITE_GATE_PASSWORD = "   ";
  assert.equal(siteGatePassword(), null);
  process.env.SITE_GATE_PASSWORD = "  test-only-gate-secret  ";
  assert.equal(siteGatePassword(), "test-only-gate-secret");
} finally {
  if (previous === undefined) delete process.env.SITE_GATE_PASSWORD;
  else process.env.SITE_GATE_PASSWORD = previous;
}

assert.equal(safeNextPath(null), "/");
assert.equal(safeNextPath(""), "/");
assert.equal(safeNextPath("https://evil.example"), "/");
assert.equal(safeNextPath("//evil.example"), "/");
assert.equal(safeNextPath("/\\evil.example"), "/");
assert.equal(safeNextPath("/gate"), "/");
assert.equal(safeNextPath("/gate?error=1"), "/");
assert.equal(isSiteGateOpen("/gate"), true);
assert.equal(isSiteGateOpen("/api/site-gate"), true);
assert.equal(isSiteGateOpen("/robots.txt"), true);
assert.equal(isSiteGateOpen("/sign-in"), false);
assert.equal(isSiteGateOpen("/api/health"), false);
assert.equal(safeNextPath("/inbox"), "/inbox");
assert.equal(safeNextPath("/inbox?ad=1"), "/inbox?ad=1");

async function main() {
  const first = await siteGateToken("test-only-gate-secret");
  const second = await siteGateToken("test-only-gate-secret");
  const other = await siteGateToken("other-test-secret");
  assert.equal(first, second);
  assert.equal(siteGateTokensMatch(first, second), true);
  assert.equal(siteGateTokensMatch(first, other), false);
  assert.equal(siteGateTokensMatch(first, "short"), false);
  assert.equal(first.includes("test-only-gate-secret"), false);
  console.log("site gate ok");
}

void main();
