/** Reading @font-face rules, to put only the font files an ad needs into its picture. */

/** The families of a font-family value, lower case and without quotes, in their order. */
export function familyNames(value: string): string[] {
  return (value.match(/\s*(?:"[^"]*"|'[^']*'|[^,]+)/g) ?? []).map((name) => name.trim().replace(/^["']|["']$/g, "").toLowerCase()).filter(Boolean);
}

/** The files of a src value: woff2 first, since every browser that can draw the ad reads it. local() has no file. */
export function fontUrls(src: string): string[] {
  const urls = [...src.matchAll(/url\(\s*("[^"]*"|'[^']*'|[^)]*)\s*\)/g)].map((match) => match[1].trim().replace(/^["']|["']$/g, ""));
  return [...urls].sort((a, b) => Number(/woff2/.test(b)) - Number(/woff2/.test(a)));
}

function covers(range: string, text: string): boolean {
  if (!range) return true;
  const parts = range.split(",").flatMap((part): [number, number][] => {
    const match = part.trim().match(/^u\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i);
    if (!match) return [];
    return [[parseInt(match[1].replace(/\?/g, "0"), 16), parseInt(match[2] ?? match[1].replace(/\?/g, "f"), 16)]];
  });
  return [...text].some((char) => {
    const code = char.codePointAt(0) ?? 0;
    return parts.some(([from, to]) => code >= from && code <= to);
  });
}

/** Whether a text needs this face: its letters, and a weight near enough that the browser may have picked it. */
export function faceFits(use: { weight: number; text: string }, face: { weight: string; unicodeRange: string }): boolean {
  const [from, to = from] = (face.weight || "400").replace("normal", "400").replace("bold", "700").split(/\s+/).map(Number);
  const near = !Number.isFinite(from) || (use.weight >= from - 300 && use.weight <= to + 300);
  return near && covers(face.unicodeRange, use.text);
}
