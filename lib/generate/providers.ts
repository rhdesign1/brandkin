import type { ProviderStatus } from "@/lib/generate/types";

/** Higgsfield issues a key id and a secret. Accept either `id:secret` or the two env vars from their docs. */
export function higgsfieldCredentials(env: NodeJS.ProcessEnv = process.env): { id: string; secret: string } | null {
  const combined = env.HIGGSFIELD_API_KEY?.trim();
  if (combined && combined.includes(":")) {
    const [id, secret] = combined.split(":");
    if (id && secret) return { id, secret };
  }
  const id = env.HIGGSFIELD_KEY_ID?.trim() || env.HF_API_KEY_ID?.trim();
  const secret = env.HIGGSFIELD_KEY_SECRET?.trim() || env.HF_API_KEY_SECRET?.trim();
  if (id && secret) return { id, secret };
  return null;
}

export const GEMINI_COPY_MODEL = "gemini-4-neon";

const THINKING_LEVELS = new Set(["LOW", "MEDIUM", "HIGH", "XHIGH"]);

/** Gemini said it is out of credit or over its rate limit: skip it for a while, so each call goes straight to Claude. */
const GEMINI_PAUSE_MS = 10 * 60_000;
let geminiPausedUntil = 0;
export function geminiPaused(now = Date.now()): boolean {
  return now < geminiPausedUntil;
}

/** Neon is the composer. Claude is only used when Gemini is unset and an Anthropic key is present. */
export function copyBackend(env: NodeJS.ProcessEnv = process.env): ProviderStatus["copy"] {
  if (env.GEMINI_API_KEY?.trim()) return "gemini";
  if (env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  return "mock";
}

export function copyModelId(env: NodeJS.ProcessEnv = process.env): string {
  const backend = copyBackend(env);
  if (backend === "gemini") return env.GEMINI_MODEL?.trim() || GEMINI_COPY_MODEL;
  if (backend === "anthropic") return env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-5";
  return "mock";
}

/** HIGH is Neon's high setting. XHIGH is the maximum and is opt-in, because a generate route stops at 60 seconds. */
export function geminiThinkingLevel(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.GEMINI_THINKING_LEVEL?.trim().toUpperCase();
  return raw && THINKING_LEVELS.has(raw) ? raw : "HIGH";
}

export function providerStatus(env: NodeJS.ProcessEnv = process.env): ProviderStatus {
  const copy = copyBackend(env);
  const higgsfield = Boolean(higgsfieldCredentials(env));
  const gemini = Boolean(env.GEMINI_API_KEY?.trim());
  const missing: string[] = [];
  if (copy === "mock") missing.push("GEMINI_API_KEY");
  if (!higgsfield && !gemini) missing.push("HIGGSFIELD_API_KEY (key id and secret as id:secret) or HIGGSFIELD_KEY_ID and HIGGSFIELD_KEY_SECRET");
  return {
    copy,
    image: higgsfield ? "higgsfield" : gemini ? "gemini" : "mock",
    critic: copy,
    missing,
  };
}

type GeminiPart = { text?: string; thought?: boolean };
type GeminiPayload = { candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[] };

function geminiAnswer(payload: GeminiPayload): string | null {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const text = parts.filter((part) => part.text && part.thought !== true).map((part) => part.text).join("");
  const trimmed = text.trim();
  return trimmed || null;
}

/** Short ad lines need little thought; a caller can ask for less than the configured level to answer sooner. */
export type ThinkingLevel = "LOW" | "MEDIUM" | "HIGH" | "XHIGH";

function geminiBody(system: string, user: string, options: { json: boolean; maxOutputTokens: number; thinking?: ThinkingLevel }, env: NodeJS.ProcessEnv): string {
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: options.maxOutputTokens,
    thinkingConfig: { thinkingLevel: options.thinking ?? geminiThinkingLevel(env), includeThoughts: false },
  };
  if (options.json) generationConfig.responseMimeType = "application/json";
  return JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig,
  });
}

async function geminiText(system: string, user: string, options: { json: boolean; maxOutputTokens: number; signal?: AbortSignal; thinking?: ThinkingLevel }): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_COPY_MODEL;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: geminiBody(system, user, options, process.env),
    signal: options.signal,
  });
  if (!response.ok) {
    if (response.status === 402 || response.status === 429) geminiPausedUntil = Date.now() + GEMINI_PAUSE_MS;
    console.error(`[gemini] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 400)}`);
    return null;
  }
  const payload = (await response.json()) as GeminiPayload;
  const answer = geminiAnswer(payload);
  if (!answer) console.error(`[gemini] ${model} returned no text (finish: ${payload.candidates?.[0]?.finishReason ?? "none"})`);
  return answer;
}

async function* geminiDeltas(system: string, user: string, thinking?: ThinkingLevel): AsyncGenerator<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return;
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_COPY_MODEL;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: geminiBody(system, user, { json: false, maxOutputTokens: 2048, thinking }, process.env),
  });
  if (!response.ok || !response.body) {
    if (response.status === 402 || response.status === 429) geminiPausedUntil = Date.now() + GEMINI_PAUSE_MS;
    console.error(`[gemini] ${model} stream answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 200)}`);
    return;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  while (true) {
    const step = await reader.read();
    if (step.done) break;
    buffer += decoder.decode(step.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const chunk = geminiAnswer(JSON.parse(data) as GeminiPayload);
        if (!chunk) continue;
        text += chunk;
        const lineText = text.replace(/\s+/g, " ").trim();
        if (lineText) yield lineText;
      } catch {
        // Ignore a partial SSE line.
      }
    }
  }
}

/** Compose copy. Gemini 4 Neon is first. Claude runs only when Neon is unset or its call returns nothing and an Anthropic key is present. */
export async function composeText(
  system: string,
  user: string,
  options: { json?: boolean; maxOutputTokens?: number; timeoutMs?: number; thinking?: ThinkingLevel } = {},
): Promise<{ text: string | null; provider: ProviderStatus["copy"] }> {
  const json = options.json === true;
  const maxOutputTokens = options.maxOutputTokens ?? (json ? 8192 : 2048);
  // Answer before the route's 60 second limit, and leave Claude time to answer when Gemini is slow.
  const deadline = Date.now() + (options.timeoutMs ?? 50_000);
  const hasClaude = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  if (process.env.GEMINI_API_KEY?.trim() && !geminiPaused()) {
    const started = Date.now();
    const budget = Math.max(5_000, deadline - started - (hasClaude ? 20_000 : 0));
    const text = await geminiText(system, user, { json, maxOutputTokens, signal: AbortSignal.timeout(budget), thinking: options.thinking }).catch((error) => { console.error("[gemini] call failed:", error); return null; });
    if (text) return { text, provider: "gemini" };
    console.warn(`[gemini] no answer after ${Date.now() - started} ms${hasClaude ? ", trying Claude" : ""}`);
  }
  if (hasClaude) {
    const started = Date.now();
    const text = await anthropicText(system, user, Math.min(maxOutputTokens, 8192), AbortSignal.timeout(Math.max(5_000, deadline - started))).catch((error) => { console.error("[anthropic] call failed:", error); return null; });
    console.log(`[anthropic] ${text ? "answered" : "no answer"} in ${Date.now() - started} ms`);
    if (text) return { text, provider: "anthropic" };
  }
  return { text: null, provider: "mock" };
}

export async function* composeDeltas(system: string, user: string, options: { thinking?: ThinkingLevel } = {}): AsyncGenerator<string> {
  if (process.env.GEMINI_API_KEY?.trim() && !geminiPaused()) {
    let yielded = false;
    for await (const text of geminiDeltas(system, user, options.thinking)) {
      yielded = true;
      yield text;
    }
    if (yielded) return;
  }
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    yield* anthropicDeltas(system, user);
  }
}

async function anthropicText(system: string, user: string, maxTokens = 1200, signal?: AbortSignal): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-5";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      ...(process.env.ANTHROPIC_WORKSPACE_ID?.trim() ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID.trim() } : {}),
    },
    signal,
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!response.ok) {
    console.error(`[anthropic] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 400)}`);
    return null;
  }
  const payload = (await response.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string };
  const text = payload.content?.find((block) => block.type === "text")?.text ?? null;
  if (!text) console.error(`[anthropic] ${model} returned no text (stop: ${payload.stop_reason ?? "none"})`);
  return text;
}

/** Live text deltas. Yields the growing headline when a key is set. */
async function* anthropicDeltas(system: string, user: string): AsyncGenerator<string> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return;
  const model = process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-5";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      ...(process.env.ANTHROPIC_WORKSPACE_ID?.trim() ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID.trim() } : {}),
    },
    body: JSON.stringify({
      model,
      max_tokens: 200,
      stream: true,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!response.ok || !response.body) {
    console.error(`[anthropic] ${model} stream answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 200)}`);
    return;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  while (true) {
    const step = await reader.read();
    if (step.done) break;
    buffer += decoder.decode(step.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const payload = JSON.parse(data) as { delta?: { text?: string } };
        if (payload.delta?.text) {
          text += payload.delta.text;
          yield text.replace(/\s+/g, " ").trim();
        }
      } catch {
        // Ignore a partial SSE line.
      }
    }
  }
}

type HiggsfieldImage = { url?: string };

/** Image prompt must not ask for rendered text. Polls the documented status URL for a short window. */
export async function higgsfieldImage(prompt: string): Promise<string | null> {
  const creds = higgsfieldCredentials();
  if (!creds) return null;
  const submitted = await fetch("https://api.higgsfield.ai/higgsfield-ai/soul/v2/standard", {
    method: "POST",
    headers: {
      Authorization: `Key ${creds.id}:${creds.secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt: `${prompt}. No text, no letters, no logo, no watermark.` }),
  });
  if (!submitted.ok) return null;
  const job = (await submitted.json()) as { request_id?: string; status_url?: string };
  const statusUrl = job.status_url || (job.request_id ? `https://api.higgsfield.ai/requests/${job.request_id}/status` : "");
  if (!statusUrl) return null;
  // Soul usually needs 15-30 s; twelve seconds of polling gave up on nearly every image.
  for (let attempt = 0; attempt < 14; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const status = await fetch(statusUrl, { headers: { Authorization: `Key ${creds.id}:${creds.secret}` } });
    if (!status.ok) return null;
    const body = (await status.json()) as { status?: string; images?: HiggsfieldImage[] };
    if (body.status === "completed") return body.images?.[0]?.url ?? null;
    if (body.status === "failed" || body.status === "nsfw" || body.status === "canceled") return null;
  }
  return null;
}

/** Higgsfield when its key is set, otherwise Gemini image generation when GEMINI_API_KEY is set. */
export async function generateSupportingImage(prompt: string): Promise<{ url: string | null; provider: "higgsfield" | "gemini" | "mock" }> {
  if (higgsfieldCredentials()) {
    const url = await higgsfieldImage(prompt).catch(() => null);
    if (url) return { url, provider: "higgsfield" };
    // Fall through to Gemini: a slow or failed Higgsfield job should not leave the ad without a visual.
  }
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { url: null, provider: "mock" };
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
  }).catch(() => null);
  if (!response?.ok) return { url: null, provider: "mock" };
  const payload = await response.json() as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] };
  const inline = payload.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
  if (!inline?.data) return { url: null, provider: "mock" };
  return { url: `data:${inline.mimeType || "image/png"};base64,${inline.data}`, provider: "gemini" };
}

const INLINE_PDF_LIMIT = 14 * 1024 * 1024;

/** Upload a large file to the Gemini Files API and return its URI. Small files go inline instead. */
async function geminiFileUri(key: string, bytes: Buffer, mime: string, name: string): Promise<string | null> {
  const start = await fetch("https://generativelanguage.googleapis.com/upload/v1beta/files", {
    method: "POST",
    headers: {
      "x-goog-api-key": key,
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.length),
      "X-Goog-Upload-Header-Content-Type": mime,
      "content-type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: name.slice(0, 120) } }),
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!start.ok || !uploadUrl) return null;
  const done = await fetch(uploadUrl, {
    method: "POST",
    headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize", "content-length": String(bytes.length) },
    body: new Uint8Array(bytes),
  });
  if (!done.ok) return null;
  const payload = (await done.json()) as { file?: { uri?: string } };
  return payload.file?.uri ?? null;
}

/** Read a document (a brand manual PDF) with Gemini and return its JSON answer. Null when Gemini is not configured or the call fails. */
export async function readDocumentJson(system: string, user: string, bytes: Buffer, mime: string, name: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_COPY_MODEL;
  let filePart: Record<string, unknown>;
  if (bytes.length <= INLINE_PDF_LIMIT) {
    filePart = { inline_data: { mime_type: mime, data: bytes.toString("base64") } };
  } else {
    const uri = await geminiFileUri(key, bytes, mime, name).catch(() => null);
    if (!uri) return null;
    filePart = { file_data: { mime_type: mime, file_uri: uri } };
  }
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [filePart, { text: user }] }],
      generationConfig: { maxOutputTokens: 4096, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "LOW", includeThoughts: false } },
    }),
  });
  if (!response.ok) return null;
  return geminiAnswer((await response.json()) as GeminiPayload);
}

export type InlineImage = { mime: string; data: string };

/** Look at a few images with Gemini and return its JSON answer. Null when Gemini is not configured or the call fails. */
export async function readImagesJson(system: string, user: string, images: InlineImage[]): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || !images.length) return null;
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_COPY_MODEL;
  const parts = [...images.map((image) => ({ inline_data: { mime_type: image.mime, data: image.data } })), { text: user }];
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      generationConfig: { maxOutputTokens: 1024, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "LOW", includeThoughts: false } },
    }),
  }).catch(() => null);
  if (!response?.ok) {
    if (response) console.error(`[gemini] style read answered ${response.status}`);
    return null;
  }
  return geminiAnswer((await response.json()) as GeminiPayload);
}
