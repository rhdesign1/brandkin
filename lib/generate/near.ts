import { embed, similarity } from "@/lib/embed";

/**
 * Lines that say the same as another company's line in other words. Four words in a row are found by code (lib/generate/leak.ts);
 * this compares the meaning.
 */

/** Above this two lines read as one idea in other words. A starting point: to be tuned on real pairs. */
export const TOO_NEAR = 0.85;
const MOST_TEXTS = 80;

export function nearOnes(lines: string[], lineVectors: number[][], textVectors: number[][], limit = TOO_NEAR): Set<string> {
  return new Set(lines.filter((_, index) => textVectors.some((vector) => similarity(lineVectors[index], vector) > limit)));
}

/** Which of the lines are too near to one of the texts. Empty when they cannot be compared. */
export async function nearLines(lines: string[], texts: string[], timeoutMs = 6_000): Promise<Set<string>> {
  // A headline or an opening line: a whole post is about too much to be near to one line.
  const others = [...new Set(texts.map((text) => text.split(/\n|(?<=[.!?])\s/)[0].trim()).filter((text) => text.split(/\s+/).length >= 3 && text.length <= 200))].slice(0, MOST_TEXTS);
  if (!lines.length || !others.length) return new Set();
  const vectors = await embed([...lines, ...others], timeoutMs).catch(() => null);
  return vectors ? nearOnes(lines, vectors.slice(0, lines.length), vectors.slice(lines.length)) : new Set();
}
