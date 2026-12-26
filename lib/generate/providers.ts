import { claudeCost } from "@/lib/claude-price";
import { spent, spentPicture, spentTokens } from "@/lib/generate/cost";
import { modelChoice } from "@/lib/generate/models";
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

/** Google's strongest model writes when Astra does not; reading manuals and pictures stays with Neon, which is proven there. */
export const GEMINI_COPY_MODEL = "gemini-4-carbon";
export const GEMINI_READ_MODEL = "gemini-4-neon";

/** Claude steps in when the others do not answer. It thinks before it writes, and the thinking counts into the token limit. */
export const CLAUDE_COPY_MODEL = "claude-sonnet-5-6";
const CLAUDE_THINKING_TOKENS = 3000;

const THINKING_LEVELS = new Set(["LOW", "MEDIUM", "HIGH", "XHIGH"]);

/** Gemini said it is out of credit or over its rate limit: skip it for a while, so each call goes straight to Claude. */
const GEMINI_PAUSE_MS = 10 * 60_000;
let geminiPausedUntil = 0;
export function geminiPaused(now = Date.now()): boolean {
  return now < geminiPausedUntil;
}

/** OpenAI's Astra writes the ad copy when its key is set: headlines, bodies and buttons. */
export const OPENAI_COPY_MODEL = "gpt-6.3-astra";

/** OpenAI said the key is out of credit or over its rate limit: skip it for a while, like Gemini. */
let openaiPausedUntil = 0;
function openaiReady(now = Date.now()): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim()) && now >= openaiPausedUntil;
}

/**
 * Who reads and summarizes (brand kits, competitors, ad structure): Gemini first, with its long context and low price,
 * then Claude, then Astra.
 */
export function copyBackend(env: NodeJS.ProcessEnv = process.env): ProviderStatus["copy"] {
  if (env.GEMINI_API_KEY?.trim()) return "gemini";
  if (env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  if (env.OPENAI_API_KEY?.trim()) return "openai";
  return "mock";
}

/** Who writes the ad copy: Astra first, then the reading backend. */
export function adCopyBackend(env: NodeJS.ProcessEnv = process.env): ProviderStatus["copy"] {
  if (env.OPENAI_API_KEY?.trim()) return "openai";
  return copyBackend(env);
}

/** The model id behind a backend, by default the one that writes the ad copy. */
export function copyModelId(env: NodeJS.ProcessEnv = process.env, backend: string = adCopyBackend(env)): string {
  if (backend === "gemini") return env.GEMINI_MODEL?.trim() || GEMINI_COPY_MODEL;
  if (backend === "anthropic") return env.ANTHROPIC_MODEL?.trim() || CLAUDE_COPY_MODEL;
  if (backend === "openai") return env.OPENAI_MODEL?.trim() || OPENAI_COPY_MODEL;
  return "mock";
}

/** HIGH is Neon's high setting. XHIGH is the maximum and is opt-in, because a generate route stops at 60 seconds. */
export function geminiThinkingLevel(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.GEMINI_THINKING_LEVEL?.trim().toUpperCase();
  return raw && THINKING_LEVELS.has(raw) ? raw : "HIGH";
}

export function providerStatus(env: NodeJS.ProcessEnv = process.env): ProviderStatus {
  const copy = adCopyBackend(env);
  const higgsfield = Boolean(higgsfieldCredentials(env));
  const gemini = Boolean(env.GEMINI_API_KEY?.trim());
  const missing: string[] = [];
  if (copy === "mock") missing.push("GEMINI_API_KEY");
  if (!higgsfield && !gemini) missing.push("HIGGSFIELD_API_KEY (key id and secret as id:secret) or HIGGSFIELD_KEY_ID and HIGGSFIELD_KEY_SECRET");
  return {
    copy,
    // Gemini is asked first: it draws to the shape the layout needs.
    image: gemini ? "gemini" : higgsfield ? "higgsfield" : "mock",
    missing,
  };
}

type GeminiPart = { text?: string; thought?: boolean };
type GeminiPayload = {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};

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

async function geminiText(system: string, user: string, options: { json: boolean; maxOutputTokens: number; signal?: AbortSignal; thinking?: ThinkingLevel; model?: string }): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const ask = (name: string) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: geminiBody(system, user, options, process.env),
    signal: options.signal,
  });
  let model = process.env.GEMINI_MODEL?.trim() || options.model || GEMINI_READ_MODEL;
  let response = await ask(model);
  // A model this key cannot use, or a request it does not take: the proven one answers instead.
  if ((response.status === 400 || response.status === 404) && model !== GEMINI_READ_MODEL) {
    console.error(`[gemini] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 300)}; asking ${GEMINI_READ_MODEL}`);
    model = GEMINI_READ_MODEL;
    response = await ask(model);
  }
  if (!response.ok) {
    if (response.status === 402 || response.status === 429) geminiPausedUntil = Date.now() + GEMINI_PAUSE_MS;
    console.error(`[gemini] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 400)}`);
    return null;
  }
  const payload = (await response.json()) as GeminiPayload;
  const usage = payload.usageMetadata;
  spentTokens(model, usage?.promptTokenCount, (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0));
  const answer = geminiAnswer(payload);
  if (!answer) console.error(`[gemini] ${model} returned no text (finish: ${payload.candidates?.[0]?.finishReason ?? "none"})`);
  return answer;
}

async function* geminiDeltas(system: string, user: string, thinking?: ThinkingLevel): AsyncGenerator<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return;
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_READ_MODEL;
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
  options: {
    json?: boolean;
    maxOutputTokens?: number;
    timeoutMs?: number;
    thinking?: ThinkingLevel;
    /** "copy" is ad copy a person reads, which Astra writes first; "read" (the default) is summarizing and labelling. */
    task?: "copy" | "read";
  } = {},
): Promise<{ text: string | null; provider: ProviderStatus["copy"] }> {
  const json = options.json === true;
  const maxOutputTokens = options.maxOutputTokens ?? (json ? 8192 : 2048);
  // Answer before the route's 60 second limit, and leave Claude time to answer when Gemini is slow.
  const deadline = Date.now() + (options.timeoutMs ?? 50_000);
  const hasClaude = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim()) && !geminiPaused();
  const lead = options.task === "copy" ? modelChoice().copy ?? "openai" : null;
  if (lead === "anthropic" && hasClaude) {
    const started = Date.now();
    const text = await anthropicText(system, user, Math.min(maxOutputTokens, 8192), AbortSignal.timeout(Math.max(5_000, deadline - started - (openaiReady() || hasGemini ? 12_000 : 0))), modelChoice().copyModel).catch((error) => { console.error("[anthropic] call failed:", error); return null; });
    console.log(`[anthropic] ${text ? "answered" : "no answer"} in ${Date.now() - started} ms`);
    if (text) return { text, provider: "anthropic" };
  }
  if (lead && lead !== "gemini" && openaiReady()) {
    const started = Date.now();
    // Keep time for Gemini or Claude to answer if Astra does not.
    const budget = Math.max(5_000, deadline - started - (hasGemini || hasClaude ? 15_000 : 0));
    const text = await openaiText(system, user, { maxOutputTokens, thinking: options.thinking, signal: AbortSignal.timeout(budget) }).catch((error) => { console.error("[openai] call failed:", error); return null; });
    if (text) return { text, provider: "openai" };
    console.warn(`[openai] no answer after ${Date.now() - started} ms`);
  }
  if (process.env.GEMINI_API_KEY?.trim() && !geminiPaused()) {
    const started = Date.now();
    const budget = Math.max(5_000, deadline - started - (hasClaude ? 20_000 : 0));
    const text = await geminiText(system, user, { json, maxOutputTokens, signal: AbortSignal.timeout(budget), thinking: options.thinking, model: options.task === "copy" ? GEMINI_COPY_MODEL : GEMINI_READ_MODEL }).catch((error) => { console.error("[gemini] call failed:", error); return null; });
    if (text) return { text, provider: "gemini" };
    console.warn(`[gemini] no answer after ${Date.now() - started} ms${hasClaude ? ", trying Claude" : ""}`);
  }
  if (hasClaude) {
    const started = Date.now();
    const text = await anthropicText(system, user, Math.min(maxOutputTokens, 8192), AbortSignal.timeout(Math.max(5_000, deadline - started))).catch((error) => { console.error("[anthropic] call failed:", error); return null; });
    console.log(`[anthropic] ${text ? "answered" : "no answer"} in ${Date.now() - started} ms`);
    if (text) return { text, provider: "anthropic" };
  }
  if (options.task !== "copy" && openaiReady()) {
    const text = await openaiText(system, user, { maxOutputTokens, thinking: options.thinking, signal: AbortSignal.timeout(Math.max(5_000, deadline - Date.now())) }).catch((error) => { console.error("[openai] call failed:", error); return null; });
    if (text) return { text, provider: "openai" };
  }
  return { text: null, provider: "mock" };
}

/** Live text for a headline as it is written: Astra, then Gemini, then Claude. `onProvider` hears who is writing. */
export async function* composeDeltas(system: string, user: string, options: { thinking?: ThinkingLevel; onProvider?: (provider: ProviderStatus["copy"]) => void } = {}): AsyncGenerator<string> {
  if (openaiReady()) {
    let yielded = false;
    for await (const text of openaiDeltas(system, user, options.thinking)) {
      if (!yielded) options.onProvider?.("openai");
      yielded = true;
      yield text;
    }
    if (yielded) return;
  }
  if (process.env.GEMINI_API_KEY?.trim() && !geminiPaused()) {
    let yielded = false;
    for await (const text of geminiDeltas(system, user, options.thinking)) {
      if (!yielded) options.onProvider?.("gemini");
      yielded = true;
      yield text;
    }
    if (yielded) return;
  }
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    let yielded = false;
    for await (const text of anthropicDeltas(system, user)) {
      if (!yielded) options.onProvider?.("anthropic");
      yielded = true;
      yield text;
    }
  }
}

async function anthropicText(system: string, user: string, maxTokens = 1200, signal?: AbortSignal, named?: string): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;
  const model = named || process.env.ANTHROPIC_MODEL?.trim() || CLAUDE_COPY_MODEL;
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
      max_tokens: maxTokens + CLAUDE_THINKING_TOKENS,
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!response.ok) {
    console.error(`[anthropic] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 400)}`);
    return null;
  }
  const payload = (await response.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string; usage?: { input_tokens?: number; output_tokens?: number } };
  spent(model, claudeCost(model, { input: payload.usage?.input_tokens ?? 0, output: payload.usage?.output_tokens ?? 0 }));
  const text = payload.content?.find((block) => block.type === "text")?.text ?? null;
  if (!text) console.error(`[anthropic] ${model} returned no text (stop: ${payload.stop_reason ?? "none"})`);
  return text;
}

/** Live text deltas. Yields the growing headline when a key is set. */
async function* anthropicDeltas(system: string, user: string): AsyncGenerator<string> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return;
  const model = process.env.ANTHROPIC_MODEL?.trim() || CLAUDE_COPY_MODEL;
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
      max_tokens: 200 + CLAUDE_THINKING_TOKENS,
      output_config: { effort: "low" },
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

/** Astra's reasoning effort. It has no "none"; short copy uses low. */
const OPENAI_EFFORT: Record<ThinkingLevel, string> = { LOW: "low", MEDIUM: "medium", HIGH: "high", XHIGH: "xhigh" };

function openaiRequest(system: string, user: string, options: { maxOutputTokens: number; thinking?: ThinkingLevel; stream?: boolean }): string {
  return JSON.stringify({
    model: process.env.OPENAI_MODEL?.trim() || OPENAI_COPY_MODEL,
    instructions: system,
    input: user,
    reasoning: { effort: OPENAI_EFFORT[options.thinking ?? "MEDIUM"] },
    // The limit counts reasoning tokens too, so even a one-line headline gets room to think.
    max_output_tokens: Math.max(4096, options.maxOutputTokens),
    ...(options.stream ? { stream: true } : {}),
  });
}

function openaiHeaders(key: string): Record<string, string> {
  return { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
}

async function openaiFailed(response: Response, label: string): Promise<void> {
  // A bad key, a model the project cannot use, the rate limit or an empty balance: stop asking for a while.
  if ([401, 402, 403, 404, 429].includes(response.status)) openaiPausedUntil = Date.now() + GEMINI_PAUSE_MS;
  console.error(`[openai] ${label} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 300)}`);
}

type OpenAIPayload = {
  status?: string;
  incomplete_details?: { reason?: string };
  output_text?: string;
  output?: { type?: string; content?: { type?: string; text?: string }[] }[];
  usage?: { input_tokens?: number; output_tokens?: number };
};

/** The answer's text: the message items' output_text parts, skipping reasoning items. */
export function openaiAnswer(payload: OpenAIPayload): string | null {
  const direct = typeof payload.output_text === "string" ? payload.output_text : "";
  const text = direct || (payload.output ?? [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content ?? [])
    .filter((part) => part.type === "output_text" && part.text)
    .map((part) => part.text)
    .join("");
  return text.trim() || null;
}

async function openaiText(system: string, user: string, options: { maxOutputTokens: number; thinking?: ThinkingLevel; signal?: AbortSignal }): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  const started = Date.now();
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: openaiHeaders(key),
    body: openaiRequest(system, user, options),
    signal: options.signal,
  });
  if (!response.ok) {
    await openaiFailed(response, "text");
    return null;
  }
  const payload = (await response.json()) as OpenAIPayload;
  spentTokens(process.env.OPENAI_MODEL?.trim() || OPENAI_COPY_MODEL, payload.usage?.input_tokens, payload.usage?.output_tokens);
  const answer = openaiAnswer(payload);
  if (!answer) console.error(`[openai] returned no text (status: ${payload.status ?? "none"}, ${payload.incomplete_details?.reason ?? ""})`);
  else console.log(`[openai] answered in ${Date.now() - started} ms`);
  return answer;
}

/** Streamed text from the Responses API: each response.output_text.delta adds to the line. */
async function* openaiDeltas(system: string, user: string, thinking?: ThinkingLevel): AsyncGenerator<string> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return;
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: openaiHeaders(key),
    body: openaiRequest(system, user, { maxOutputTokens: 2048, thinking, stream: true }),
    signal: AbortSignal.timeout(30_000),
  }).catch((error) => { console.error("[openai] stream failed:", error); return null; });
  if (!response) return;
  if (!response.ok || !response.body) {
    await openaiFailed(response, "stream");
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
        const event = JSON.parse(data) as { type?: string; delta?: string; message?: string; error?: { message?: string } };
        if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
          text += event.delta;
          yield text.replace(/\s+/g, " ").trim();
        } else if (event.type === "error" || event.type === "response.failed") {
          console.error(`[openai] stream error: ${event.message ?? event.error?.message ?? event.type}`);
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
  const submitted = await fetch(`https://api.higgsfield.ai/${HIGGSFIELD_MODEL}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${creds.id}:${creds.secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt: /\bno (?:text|words|letters)\b/i.test(prompt) ? prompt : `${prompt.replace(/[.\s]+$/, "")}. No text, no letters, no logo, no watermark.` }),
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

/** The picture model. It takes an exact shape; GEMINI_IMAGE_MODEL swaps it, for example for a finer one. */
export const GEMINI_IMAGE_MODEL = "gemini-nano-banana-3";
export const HIGGSFIELD_MODEL = "higgsfield-ai/soul/v2/standard";

export function imageModelId(provider: string, env: NodeJS.ProcessEnv = process.env): string {
  const picked = modelChoice().picture;
  if (provider === "gemini") return (picked?.startsWith("gemini") ? picked : null) || env.GEMINI_IMAGE_MODEL?.trim() || GEMINI_IMAGE_MODEL;
  return provider === "higgsfield" ? HIGGSFIELD_MODEL : provider;
}

/** 2K, so a picture that fills a 1080 px ad is never stretched. */
export const imageSize = (env: NodeJS.ProcessEnv = process.env): string => modelChoice().pictureSize || env.GEMINI_IMAGE_SIZE?.trim() || "2K";

/** The shapes the picture model draws. */
export const IMAGE_RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"] as const;
export type ImageRatio = (typeof IMAGE_RATIOS)[number];

/** The closest shape the model draws to a width over height; 1.2:1 becomes 5:4. */
export function nearestRatio(ratio: number): ImageRatio {
  const off = (name: ImageRatio) => {
    const [w, h] = name.split(":").map(Number);
    return Math.abs(Math.log(w / h) - Math.log(ratio));
  };
  return [...IMAGE_RATIOS].sort((a, b) => off(a) - off(b))[0];
}

type MadeImage = { url: string | null; provider: "higgsfield" | "gemini" | "mock" };

async function geminiImage(prompt: string, ratio: ImageRatio): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const model = imageModelId("gemini");
  const size = imageSize();
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: ratio, imageSize: size } },
    }),
    signal: AbortSignal.timeout(45_000),
  }).catch((error) => { console.error("[gemini] picture failed:", error); return null; });
  if (!response) return null;
  if (!response.ok) {
    console.error(`[gemini] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 300)}`);
    return null;
  }
  const payload = await response.json() as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] };
  const inline = payload.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
  if (inline?.data) spentPicture(model, size);
  return inline?.data ? `data:${inline.mimeType || "image/png"};base64,${inline.data}` : null;
}

/** One picture in the shape the layout needs. Gemini draws it; Higgsfield, which takes no shape here, only steps in when Gemini does not answer. */
export async function generateSupportingImage(prompt: string, ratio: ImageRatio = "1:1"): Promise<MadeImage> {
  const soul = async (): Promise<MadeImage | null> => {
    const url = higgsfieldCredentials() ? await higgsfieldImage(prompt).catch(() => null) : null;
    if (url) spentPicture(HIGGSFIELD_MODEL);
    return url ? { url, provider: "higgsfield" } : null;
  };
  // Asked for by name, Higgsfield draws first, so the two can be compared on the same ads.
  const first = modelChoice().picture === "higgsfield" ? await soul() : null;
  if (first) return first;
  const drawn = await geminiImage(prompt, ratio);
  if (drawn) return { url: drawn, provider: "gemini" };
  return (first === null && modelChoice().picture !== "higgsfield" ? await soul() : null) ?? { url: null, provider: "mock" };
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
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_READ_MODEL;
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

/**
 * A JSON answer from Gemini about a text and, when given, a few pictures: the judging and planning it does when Claude is
 * not there. Google's strongest model is asked first and the proven one when that is refused. Null without a key or an answer.
 */
export async function geminiJson(system: string, user: string, images: InlineImage[] = [], options: { thinking?: ThinkingLevel; timeoutMs?: number; maxOutputTokens?: number } = {}): Promise<{ text: string; model: string } | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || geminiPaused()) return null;
  const signal = AbortSignal.timeout(options.timeoutMs ?? 30_000);
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [...images.map((image) => ({ inline_data: { mime_type: image.mime, data: image.data } })), { text: user }] }],
    generationConfig: { maxOutputTokens: options.maxOutputTokens ?? 8192, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: options.thinking ?? "LOW", includeThoughts: false } },
  });
  const ask = (name: string) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body, signal });
  let model = GEMINI_COPY_MODEL;
  let response = await ask(model);
  if ((response.status === 400 || response.status === 404) && model !== GEMINI_READ_MODEL) {
    console.error(`[gemini] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 300)}; asking ${GEMINI_READ_MODEL}`);
    model = GEMINI_READ_MODEL;
    response = await ask(model);
  }
  if (!response.ok) {
    if (response.status === 402 || response.status === 429) geminiPausedUntil = Date.now() + GEMINI_PAUSE_MS;
    console.error(`[gemini] ${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 300)}`);
    return null;
  }
  const payload = (await response.json()) as GeminiPayload;
  const usage = payload.usageMetadata;
  spentTokens(model, usage?.promptTokenCount, (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0));
  const text = geminiAnswer(payload);
  if (!text) console.error(`[gemini] ${model} returned no text (finish: ${payload.candidates?.[0]?.finishReason ?? "none"})`);
  return text ? { text, model } : null;
}

/** Look at a few images with Gemini and return its JSON answer. Null when Gemini is not configured or the call fails. */
export async function readImagesJson(system: string, user: string, images: InlineImage[]): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || !images.length) return null;
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_READ_MODEL;
  const parts = [...images.map((image) => ({ inline_data: { mime_type: image.mime, data: image.data } })), { text: user }];
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      generationConfig: { maxOutputTokens: 4096, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "LOW", includeThoughts: false } },
    }),
  }).catch(() => null);
  if (!response?.ok) {
    if (response) console.error(`[gemini] style read answered ${response.status}`);
    return null;
  }
  return geminiAnswer((await response.json()) as GeminiPayload);
}
