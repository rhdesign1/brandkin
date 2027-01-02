/** The colour an ad is remembered by, as a plain word. Read from its pixels, so it says nothing of whose ad it is. */

export const COLOURS = ["white", "black", "grey", "beige", "red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"] as const;
export type Colour = (typeof COLOURS)[number];

export function colourName(r: number, g: number, b: number): Colour {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 510;
  const spread = (max - min) / 255;
  if (light < 0.12) return "black";
  if (spread < 0.09) return light > 0.92 ? "white" : light < 0.22 ? "black" : "grey";
  const hue = 60 * (max === r ? (((g - b) / (max - min)) + 6) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4);
  if (light > 0.94) return "white";
  if (hue >= 15 && hue < 65 && light > 0.75 && spread < 0.3) return "beige";
  if (hue < 14 || hue >= 346) return "red";
  if (hue < 42) return "orange";
  if (hue < 66) return "yellow";
  if (hue < 160) return "green";
  if (hue < 192) return "teal";
  if (hue < 256) return "blue";
  return hue < 292 ? "purple" : "pink";
}

export function hexColour(hex: string): Colour | null {
  const found = /^#([0-9a-f]{6})$/i.exec(hex)?.[1];
  if (!found) return null;
  const value = parseInt(found, 16);
  return colourName(value >> 16, (value >> 8) & 255, value & 255);
}

/**
 * The colour of a small RGB picture. A real hue that covers a fifth of it is what people remember, even on a larger white,
 * grey or black ground.
 */
export function mainColour(pixels: Uint8Array | Buffer): Colour | null {
  const counts = new Map<Colour, number>();
  const total = Math.floor(pixels.length / 3);
  if (!total) return null;
  for (let i = 0; i + 2 < pixels.length; i += 3) {
    const name = colourName(pixels[i], pixels[i + 1], pixels[i + 2]);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  const hue = ranked.find(([name]) => !["white", "black", "grey", "beige"].includes(name));
  return hue && hue[1] / total >= 0.2 ? hue[0] : ranked[0][0];
}
