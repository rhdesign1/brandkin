import assert from "node:assert/strict";
import { adCopyBackend, composeDeltas, composeText, copyBackend, copyModelId, geminiThinkingLevel, generateSupportingImage, imageModelId, imageSize, nearestRatio, openaiAnswer, providerStatus } from "./providers";
import { readChoice, withModels } from "./models";

const saved = {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL,
  GEMINI_THINKING_LEVEL: process.env.GEMINI_THINKING_LEVEL,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  OPENAI_MODEL: process.env.OPENAI_MODEL,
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
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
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
  assert.equal(status.image, "gemini");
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

  // Astra: ad copy goes to it first; reading stays with Gemini.
  assert.equal(openaiAnswer({ output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: " Hello " }] }] }), "Hello");
  assert.equal(openaiAnswer({ output_text: "direct" }), "direct");
  assert.equal(openaiAnswer({ output: [] }), null);
  process.env.OPENAI_API_KEY = "openai-test-key";
  assert.equal(copyBackend(), "gemini");
  assert.equal(adCopyBackend(), "openai");
  assert.equal(providerStatus().copy, "openai");
  // The log names the model that writes the copy, not the one that reads websites.
  assert.equal(copyModelId(), "gpt-6.3-astra");
  assert.equal(copyModelId(process.env, "gemini"), "gemini-4-carbon");
  // A set of models for one piece of work takes only names from the list.
  assert.deepEqual(readChoice({ director: "claude-opus-5-6", critic: "anything", picture: "higgsfield", pictureSize: "8K", copy: "anthropic" }), { copy: "anthropic", director: "claude-opus-5-6", picture: "higgsfield" });
  assert.deepEqual(readChoice("x"), {});
  assert.equal(await withModels({ picture: "gemini-3-pro-image", pictureSize: "4K" }, async () => `${imageModelId("gemini")} ${imageSize()}`), "gemini-3-pro-image 4K");
  assert.equal(`${imageModelId("gemini")} ${imageSize()}`, "gemini-nano-banana-3 2K");
  {
    // Ad copy asks Google's strongest model, and the proven one when that is refused.
    const openai = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    const asked: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      asked.push(url.split("/models/")[1] ?? url);
      if (url.includes("gemini-4-carbon")) return new Response("unknown model", { status: 404 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }), { status: 200 });
    }) as typeof fetch;
    const written = await composeText("system", "user", { json: true, task: "copy" });
    assert.equal(written.provider, "gemini");
    assert.deepEqual(asked, ["gemini-4-carbon:generateContent", "gemini-4-neon:generateContent"]);
    process.env.OPENAI_API_KEY = openai;
  }
  const seen: string[] = [];
  let openaiBody = "";
  let openaiAuth = "";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    seen.push(url);
    if (url === "https://api.openai.com/v1/responses") {
      openaiBody = String(init?.body || "");
      openaiAuth = new Headers(init?.headers).get("authorization") || "";
      return new Response(JSON.stringify({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: "{\"body\":\"b\",\"cta\":\"Go\"}" }] }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "gemini read" }] } }] }), { status: 200 });
  }) as typeof fetch;
  const copy = await composeText("system", "user", { json: true, task: "copy", thinking: "LOW" });
  assert.equal(copy.provider, "openai");
  assert.equal(copy.text, "{\"body\":\"b\",\"cta\":\"Go\"}");
  assert.equal(openaiAuth, "Bearer openai-test-key");
  const request = JSON.parse(openaiBody) as { model: string; instructions: string; input: string; reasoning: { effort: string }; max_output_tokens: number };
  assert.equal(request.model, "gpt-6.3-astra");
  assert.equal(request.instructions, "system");
  assert.equal(request.input, "user");
  assert.equal(request.reasoning.effort, "low");
  assert.ok(request.max_output_tokens >= 4096);
  const read = await composeText("system", "user", { json: true });
  assert.equal(read.provider, "gemini");
  assert.equal(seen.filter((url) => url.includes("openai")).length, 1);

  // An empty balance pauses Astra, and copy falls back to Gemini.
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("openai")) return new Response("{\"error\":{\"code\":\"insufficient_quota\"}}", { status: 429 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "gemini copy" }] } }] }), { status: 200 });
  }) as typeof fetch;
  const errors = console.error;
  console.error = () => {};
  const paused = await composeText("system", "user", { task: "copy" });
  console.error = errors;
  assert.equal(paused.provider, "gemini");
  assert.equal(paused.text, "gemini copy");

  // The headline's writer is the one that answered: Astra is paused here, so Gemini wrote it.
  globalThis.fetch = (async () => new Response(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "A line" }] } }] })}\n\n`, { status: 200 })) as typeof fetch;
  let writer = "";
  for await (const line of composeDeltas("system", "user", { onProvider: (provider) => { writer = provider; } })) assert.equal(line, "A line");
  assert.equal(writer, "gemini");

  // Pictures come in the shape asked for; Higgsfield only steps in when Gemini does not answer.
  assert.equal(nearestRatio(1080 / 1350), "4:5");
  assert.equal(nearestRatio(1080 / 1920), "9:16");
  assert.equal(nearestRatio(1200 / 1000), "5:4");
  let asked = { url: "", ratio: "" };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const sent = JSON.parse(String(init?.body)) as { generationConfig: { imageConfig: { aspectRatio: string } } };
    asked = { url: String(input), ratio: sent.generationConfig.imageConfig.aspectRatio };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: "AAAA" } }] } }] }), { status: 200 });
  }) as typeof fetch;
  const picture = await generateSupportingImage("a desk", "9:16");
  assert.deepEqual(picture, { url: "data:image/png;base64,AAAA", provider: "gemini" });
  assert.equal(asked.ratio, "9:16");
  assert.ok(asked.url.includes(imageModelId("gemini")));
} finally {
  restore();
}

console.log("provider routing ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
