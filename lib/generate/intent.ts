export function needsQuestion(brief: string): boolean {
  return brief.trim().split(/\s+/).filter(Boolean).length < 10;
}

export function readFollowUp(text: string): { kind: "like"; index: number } | { kind: "stat" } | { kind: "bolder" } | { kind: "refine"; text: string } {
  const like = text.match(/more like\s+#?\s*(\d+)/i);
  if (like) {
    const index = Number(like[1]);
    if (index >= 1) return { kind: "like", index };
  }
  if (/\bstat\b|number hook|proof hook/i.test(text)) return { kind: "stat" };
  if (/bolder|louder|stronger/i.test(text)) return { kind: "bolder" };
  return { kind: "refine", text: text.trim() };
}

type Rgb = { hex: string; count: number };

function channels(hex: string): [number, number, number] | null {
  const raw = hex.replace("#", "");
  if (raw.length < 6) return null;
  return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
}

function luminance(hex: string): number {
  const rgb = channels(hex);
  if (!rgb) return 0;
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
}

function saturation(hex: string): number {
  const rgb = channels(hex);
  if (!rgb) return 0;
  const max = Math.max(...rgb);
  const min = Math.min(...rgb);
  if (max === 0) return 0;
  return (max - min) / max;
}

/** Turn raw computed-style hits into a small palette with roles. */
export function classifyPalette(entries: Rgb[]): { hex: string; role: "primary" | "accent" | "background" | "text" | "other"; count: number }[] {
  const ranked = entries
    .filter((item) => /^#[0-9a-fA-F]{6}$/.test(item.hex) && item.count > 0)
    .sort((a, b) => b.count - a.count);
  const used = new Set<string>();
  const take = (role: "primary" | "accent" | "background" | "text" | "other", pick: Rgb | undefined) => {
    if (!pick || used.has(pick.hex)) return null;
    used.add(pick.hex);
    return { hex: pick.hex, role, count: pick.count };
  };
  const background = ranked.find((item) => luminance(item.hex) > 0.9);
  const text = ranked.find((item) => luminance(item.hex) < 0.22);
  const accent = [...ranked].sort((a, b) => saturation(b.hex) - saturation(a.hex)).find((item) => saturation(item.hex) > 0.35 && luminance(item.hex) > 0.15 && luminance(item.hex) < 0.92);
  const primary = ranked.find((item) => item !== background && item !== text && item !== accent && luminance(item.hex) > 0.12 && luminance(item.hex) < 0.9);
  const chosen = [take("background", background), take("text", text), take("primary", primary), take("accent", accent)].filter((item): item is NonNullable<typeof item> => Boolean(item));
  for (const item of ranked) {
    if (chosen.length >= 6) break;
    const extra = take("other", item);
    if (extra) chosen.push(extra);
  }
  return chosen;
}
