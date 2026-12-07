import type { AdCopy, AdFormat, BrandKit } from "@/lib/generate/types";

/** Text lives in the template. The image model only supplies a background with no lettering. */
export function archetypeHtml(input: {
  archetypeNo: number;
  copy: AdCopy;
  format: AdFormat;
  colors: { bg: string; fg: string; accent: string };
  imageUrl: string | null;
}): string {
  const { copy, format, colors, imageUrl } = input;
  const bg = imageUrl
    ? `background-image:linear-gradient(180deg, ${colors.bg}cc, ${colors.bg}f2), url('${imageUrl}');background-size:cover;`
    : `background:${colors.bg};`;
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(copy.headline)}</title>
<style>
  html, body { margin: 0; }
  .ad { width: ${format.width}px; height: ${format.height}px; ${bg} color: ${colors.fg}; font-family: Georgia, serif; box-sizing: border-box; padding: 8%; display: flex; flex-direction: column; }
  h1 { font-size: ${Math.round(format.width / 14)}px; line-height: 0.95; margin: 0; font-weight: 500; }
  p { font-family: Arial, sans-serif; font-size: ${Math.round(format.width / 32)}px; line-height: 1.35; max-width: 34em; }
  .cta { margin-top: auto; align-self: flex-start; background: ${colors.accent}; color: ${colors.bg}; font-family: Arial, sans-serif; font-size: ${Math.round(format.width / 36)}px; border-radius: 999px; padding: 0.7em 1.2em; }
</style>
</head>
<body>
  <article class="ad">
    <h1>${escapeHtml(copy.headline)}</h1>
    <p>${escapeHtml(copy.body)}</p>
    <span class="cta">${escapeHtml(copy.cta)}</span>
  </article>
</body>
</html>`;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export function palette(kit: BrandKit | null, index: number): { bg: string; fg: string; accent: string } {
  const colors = kit?.colors?.length ? kit.colors : ["#123047", "#f4efe6", "#e4572e"];
  const bg = colors[index % colors.length] ?? "#123047";
  const accent = colors[(index + 1) % colors.length] ?? "#e4572e";
  const fg = luminance(bg) > 0.6 ? "#1c2430" : "#f7f4ee";
  return { bg, fg, accent };
}

function luminance(hex: string): number {
  const raw = hex.replace("#", "");
  if (raw.length < 6) return 0.2;
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
