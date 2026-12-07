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

export function providerStatus(env: NodeJS.ProcessEnv = process.env): ProviderStatus {
  const anthropic = Boolean(env.ANTHROPIC_API_KEY?.trim());
  const higgsfield = Boolean(higgsfieldCredentials(env));
  const gemini = Boolean(env.GEMINI_API_KEY?.trim());
  const missing: string[] = [];
  if (!anthropic) missing.push("ANTHROPIC_API_KEY");
  if (!higgsfield && !gemini) missing.push("HIGGSFIELD_API_KEY (key id and secret as id:secret) or HIGGSFIELD_KEY_ID and HIGGSFIELD_KEY_SECRET");
  return {
    copy: anthropic ? "anthropic" : "mock",
    image: higgsfield ? "higgsfield" : gemini ? "gemini" : "mock",
    critic: anthropic ? "anthropic" : "mock",
    missing,
  };
}

export async function anthropicText(system: string, user: string): Promise<string | null> {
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
    body: JSON.stringify({
      model,
      max_tokens: 1200,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { content?: { type: string; text?: string }[] };
  return payload.content?.find((block) => block.type === "text")?.text ?? null;
}

/** Live text deltas. Yields the growing headline when a key is set. */
export async function* anthropicDeltas(system: string, user: string): AsyncGenerator<string> {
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
  if (!response.ok || !response.body) return;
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
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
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
    return { url, provider: url ? "higgsfield" : "mock" };
  }
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { url: null, provider: "mock" };
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
  }).catch(() => null);
  if (!response?.ok) return { url: null, provider: "mock" };
  const payload = await response.json() as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] };
  const inline = payload.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
  if (!inline?.data) return { url: null, provider: "mock" };
  return { url: `data:${inline.mimeType || "image/png"};base64,${inline.data}`, provider: "gemini" };
}
