import assert from "node:assert/strict";
import { composeText, copyBackend, geminiThinkingLevel, providerStatus } from "./providers";

const saved = {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL,
  GEMINI_THINKING_LEVEL: process.env.GEMINI_THINKING_LEVEL,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  HIGGSFIELD_API_KEY: process.env.HIGGSFIELD_API_KEY,
  HIGGSFIELD_KEY_ID: process.env.HIGGSFIELD_KEY_ID,
  HIGGSFIELD_KEY_SECRET: process.env.HIGGSFIELD_KEY_SECRET,
};
const originalFetch = globalThis.fetch;

function restore() {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = originalFetch;
}

const fakeKey = "gemini-test-key";

async function main() {
try {
  delete process.env.GEMINI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.HIGGSFIELD_API_KEY;
  delete process.env.HIGGSFIELD_KEY_ID;
  delete process.env.HIGGSFIELD_KEY_SECRET;
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_THINKING_LEVEL;
  assert.equal(copyBackend(), "mock");
  assert.equal(providerStatus().copy, "mock");
  assert.ok(providerStatus().missing.includes("GEMINI_API_KEY"));
  assert.equal(geminiThinkingLevel(), "HIGH");

  process.env.ANTHROPIC_API_KEY = "anthropic-test-key";
  assert.equal(copyBackend(), "anthropic");
  assert.equal(providerStatus().copy, "anthropic");

  process.env.GEMINI_API_KEY = fakeKey;
  process.env.HIGGSFIELD_API_KEY = "id:secret";
  assert.equal(copyBackend(), "gemini");
  const status = providerStatus();
  assert.equal(status.copy, "gemini");
  assert.equal(status.image, "higgsfield");
  assert.equal(status.critic, "gemini");
  assert.equal(status.missing.length, 0);

  let called = "";
  let header = "";
  let body = "";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    called = String(input);
    header = new Headers(init?.headers).get("x-goog-api-key") || "";
    body = String(init?.body || "");
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ thought: true, text: "thinking" }, { text: "{\"ideas\":[]}" }] } }],
    }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;

  const composed = await composeText("system", "user", { json: true });
  assert.equal(composed.provider, "gemini");
  assert.equal(composed.text, "{\"ideas\":[]}");
  assert.equal(called, "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-neon:generateContent");
  assert.equal(called.includes(fakeKey), false);
  assert.equal(header, fakeKey);
  const parsed = JSON.parse(body) as { generationConfig: { responseMimeType?: string; thinkingConfig: { thinkingLevel: string; includeThoughts: boolean } } };
  assert.equal(parsed.generationConfig.responseMimeType, "application/json");
  assert.equal(parsed.generationConfig.thinkingConfig.thinkingLevel, "HIGH");
  assert.equal(parsed.generationConfig.thinkingConfig.includeThoughts, false);

  process.env.GEMINI_THINKING_LEVEL = "xhigh";
  assert.equal(geminiThinkingLevel(), "XHIGH");
  process.env.GEMINI_THINKING_LEVEL = "minimal";
  assert.equal(geminiThinkingLevel(), "HIGH");

  let calls = 0;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    calls += 1;
    const url = String(input);
    if (url.includes("generativelanguage.googleapis.com")) return new Response("no", { status: 500 });
    return new Response(JSON.stringify({ content: [{ type: "text", text: "claude answer" }] }), { status: 200 });
  }) as typeof fetch;
  const fallback = await composeText("system", "user", { json: true });
  assert.equal(calls, 2);
  assert.equal(fallback.provider, "anthropic");
  assert.equal(fallback.text, "claude answer");
} finally {
  restore();
}

console.log("provider routing ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
