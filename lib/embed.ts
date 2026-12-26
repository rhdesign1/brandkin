/** Text as vectors, for comparing meaning. One model for every column: vectors of two models cannot be compared. */

export const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-2";
export const EMBEDDING_SIZE = 1536;

/** One vector per text, in the same order. Null without a key, or when the answer is not what was asked for. */
export async function embed(texts: string[], timeoutMs = 20_000): Promise<number[][] | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || !texts.length) return null;
  const out: number[][] = [];
  for (let start = 0; start < texts.length; start += 100) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:batchEmbedContents`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        requests: texts.slice(start, start + 100).map((text) => ({
          model: `models/${EMBEDDING_MODEL}`,
          content: { parts: [{ text: `task: sentence similarity | query: ${text.slice(0, 8000)}` }] },
          output_dimensionality: EMBEDDING_SIZE,
        })),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null);
    const body = response?.ok ? ((await response.json().catch(() => null)) as { embeddings?: { values?: number[] }[] } | null) : null;
    if (response && !response.ok) console.error("[embed]", response.status, (await response.text().catch(() => "")).slice(0, 200));
    for (const item of body?.embeddings ?? []) if (item.values?.length === EMBEDDING_SIZE) out.push(item.values);
    if (out.length !== Math.min(texts.length, start + 100)) return null;
  }
  return out;
}

export function similarity(a: number[], b: number[]): number {
  let dot = 0, one = 0, two = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    one += a[i] * a[i];
    two += b[i] * b[i];
  }
  return one && two ? dot / Math.sqrt(one * two) : 0;
}
