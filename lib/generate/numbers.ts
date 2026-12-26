/**
 * Numbers in an ad. Each one must stand in a proof the brand has confirmed, or in what the person asked for. This finds them
 * and compares them by value, so "10,000+" and "10k" are the same number.
 */

const TOKEN = /(?<![\p{L}\p{N}#])([$€£]\s?)?(\d{1,3}(?:[,\u00a0\u202f ]\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?)(\s?(?:%|×|percent\b)|\s?(?:x|k|K|m|M|bn|B)(?![\p{L}\p{N}]))?\+?/gu;
const TIMES: Record<string, number> = { k: 1e3, m: 1e6, bn: 1e9, b: 1e9 };

export type Found = { raw: string; value: number };

export function numbersIn(text: string | null | undefined): Found[] {
  // "24/7" is a phrase, not a claim.
  const line = (text ?? "").replace(/\b24\s?\/\s?7\b/g, " ");
  return [...line.matchAll(TOKEN)].flatMap((match) => {
    const after = line.slice((match.index ?? 0) + match[0].length);
    // Part of a name or a code: "3D", "Office365", "2nd".
    if (/^\p{L}/u.test(after)) return [];
    const digits = match[2];
    const plain = /[,\u00a0\u202f ]\d{3}/.test(digits) ? digits.replace(/[,\u00a0\u202f ]/g, "") : digits.replace(",", ".");
    const unit = (match[3] ?? "").trim().toLowerCase();
    const value = Number(plain) * (TIMES[unit] ?? 1);
    return Number.isFinite(value) ? [{ raw: match[0].trim(), value: Math.round(value * 1000) / 1000 }] : [];
  });
}

/** Numbers in the ad's texts that none of the allowed texts holds. */
export function strayNumbers(texts: (string | null | undefined)[], allowed: (string | null | undefined)[]): string[] {
  const known = new Set(allowed.flatMap((text) => numbersIn(text).map((item) => item.value)));
  return [...new Set(texts.flatMap((text) => numbersIn(text)).filter((item) => !known.has(item.value)).map((item) => item.raw))];
}

/** The number a proof is about, as it is written there: the first with a unit, else the first of all. */
export function figureIn(text: string): string | null {
  const found = numbersIn(text);
  return (found.find((item) => /[%×$€£+]|[xkKmMB]$|bn$|percent$/.test(item.raw)) ?? found[0])?.raw.replace(/\s?percent$/, "%") ?? null;
}

/** What is left of a proof without its number: "196% higher response rates" is about "higher response rates". */
export function labelOf(text: string, figure: string): string {
  const at = text.indexOf(figure);
  if (at < 0) return text.trim();
  const after = text.slice(at + figure.length).replace(/^[\s,:–-]+/, "").replace(/[.\s]+$/, "");
  // The number ends the sentence: "Cuts response time by 62%". Then the whole line says what it is.
  return after.split(/\s+/).length >= 2 ? after : text.trim().replace(/[.\s]+$/, "");
}
