import { luminance } from "@/lib/generate/kit-shape";
import type { BrandKit, HouseGround, HouseStyle } from "@/lib/generate/types";

/*
 * The look of a brand's own ads, and what new ads take from it: what they stand on, their colours, how the headline is
 * set, what stands beside the words and how much text there is. Never a word, a number or a name from those ads: what an
 * ad says still comes only from the brand's profile.
 */

type Ground = "page" | "dark" | "full";

/** The style new ads follow: the brand's own, unless the person turned that off. */
export const houseOf = (kit: BrandKit | null): HouseStyle | null => (kit && !kit.business.houseOff ? kit.house ?? null : null);

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
const rgb = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
/** How far apart two colours are, 0 to about 441. Under 30 the eye takes them for one. */
export const apart = (a: string, b: string): number => Math.hypot(...rgb(a).map((part, at) => part - rgb(b)[at]));

/**
 * What an ad stands on, read off its edge: the ad shrunk to `size` by `size`, three bytes a pixel. A flat edge is a
 * ground with a colour, a smooth one a gradient, and an edge of many colours a photo.
 */
export function groundOf(pixels: Uint8Array, size: number): { ground: HouseGround; colour: string | null } {
  const ring = Math.max(2, Math.round(size * 0.08));
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  const lights: number[] = [];
  const sum = { r: 0, g: 0, b: 0 };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (x >= ring && x < size - ring && y >= ring && y < size - ring) continue;
      const at = (y * size + x) * 3;
      const [r, g, b] = [pixels[at], pixels[at + 1], pixels[at + 2]];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
      bins.set(key, { n: bin.n + 1, r: bin.r + r, g: bin.g + g, b: bin.b + b });
      lights.push(luminance(hex(r, g, b)));
      sum.r += r; sum.g += g; sum.b += b;
    }
  }
  const count = lights.length;
  if (!count) return { ground: "photo", colour: null };
  const top = [...bins.values()].sort((a, b) => b.n - a.n)[0];
  const mean = lights.reduce((total, value) => total + value, 0) / count;
  const spread = Math.sqrt(lights.reduce((total, value) => total + (value - mean) ** 2, 0) / count);
  const flat = top.n / count >= 0.5;
  if (!flat && spread >= 0.1) return { ground: "photo", colour: null };
  const colour = flat ? hex(top.r / top.n, top.g / top.n, top.b / top.n) : hex(sum.r / count, sum.g / count, sum.b / count);
  const light = luminance(colour);
  // Only a flat edge gives a colour that can be trusted; a gradient gives its kind.
  return { ground: light >= 0.9 ? "page" : light <= 0.2 ? "dark" : "full", colour: flat ? colour : null };
}

/** The colour most of a group stand on: at least two of them, and at least half, within a shade of each other. */
export function toneOf(colours: string[]): string | null {
  let best: string[] = [];
  for (const colour of colours) {
    const near = colours.filter((other) => apart(colour, other) < 30);
    if (near.length > best.length) best = near;
  }
  if (best.length < 2 || best.length * 2 < colours.length) return null;
  const parts = [0, 1, 2].map((at) => best.reduce((total, colour) => total + rgb(colour)[at], 0) / best.length);
  return hex(parts[0], parts[1], parts[2]);
}

/** What a model saw in one ad, beyond its ground. */
export type Seen = { align: "left" | "center" | null; upper: boolean; grid: boolean; picture: "product-ui" | "photography" | "illustration" | "none" | null; density: "low" | "medium" | "high" | null };

export const HOUSE_RULES = `You look at the ads one company runs, so that new ads for it can keep the same look. Describe only how they look, never what they say.

For every ad, in the order given (n is its number):
align: left when the headline is set flush left, center when it is centred.
upper: true when the headline is set in capital letters.
grid: true when the ground carries a fine grid of lines or dots.
picture: what stands beside the words. product-ui: a screen of software, or a part of one. photography: a photo. illustration: a drawing, a diagram or a 3D graphic. none: type and colour alone.
density: low for a headline and little else, medium for a headline with a line or two, high for a lot of text.

notes: one or two sentences, at most 260 characters, on the look they share: grounds and colour, how type is set, what is shown, shapes, mood. Never quote or retell any text from the ads, never give a number, a name or a claim from them, and never describe a person.`;

export const HOUSE_SCHEMA = {
  type: "object",
  properties: {
    ads: {
      type: "array",
      items: {
        type: "object",
        properties: {
          n: { type: "integer" },
          align: { type: "string", enum: ["left", "center"] },
          upper: { type: "boolean" },
          grid: { type: "boolean" },
          picture: { type: "string", enum: ["product-ui", "photography", "illustration", "none"] },
          density: { type: "string", enum: ["low", "medium", "high"] },
        },
        required: ["n", "align", "upper", "grid", "picture", "density"],
        additionalProperties: false,
      },
    },
    notes: { type: "string" },
  },
  required: ["ads", "notes"],
  additionalProperties: false,
};

const pick = <T extends string>(value: unknown, list: readonly T[]): T | null => (list.includes(value as T) ? (value as T) : null);

/** The model's answer, strictly. Notes that carry a digit or a quotation are dropped: they would repeat what an ad says. */
export function readSeen(value: unknown): { ads: Seen[]; notes: string } {
  const raw = (value ?? {}) as { ads?: unknown; notes?: unknown };
  const ads = (Array.isArray(raw.ads) ? raw.ads : []).slice(0, 12).map((item): Seen => {
    const row = (item ?? {}) as Record<string, unknown>;
    return { align: pick(row.align, ["left", "center"] as const), upper: row.upper === true, grid: row.grid === true, picture: pick(row.picture, ["product-ui", "photography", "illustration", "none"] as const), density: pick(row.density, ["low", "medium", "high"] as const) };
  });
  const notes = typeof raw.notes === "string" ? raw.notes.replace(/\s+/g, " ").trim().slice(0, 280) : "";
  return { ads, notes: /\d|["“”«»]/.test(notes) ? "" : notes };
}

/** The value most of a list share, when at least `share` of them do. */
function most<T>(values: (T | null)[], share: number): T | null {
  const known = values.filter((value): value is T => value != null);
  const counts = new Map<T, number>();
  for (const value of known) counts.set(value, (counts.get(value) ?? 0) + 1);
  const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return top && top[1] / known.length >= share ? top[0] : null;
}

/** One style from what every ad stands on and what a model saw in them. */
export function houseFrom(edges: { ground: HouseGround; colour: string | null }[], seen: { ads: Seen[]; notes: string } | null, signature: string, readAt: string): HouseStyle | null {
  if (!edges.length) return null;
  const tone = (ground: HouseGround) => toneOf(edges.flatMap((edge) => (edge.ground === ground && edge.colour ? [edge.colour] : [])));
  const tones = Object.fromEntries((["page", "full", "dark"] as const).flatMap((ground) => { const colour = tone(ground); return colour ? [[ground, colour]] : []; }));
  const ads = seen?.ads ?? [];
  const densities = ads.flatMap((ad) => ad.density ?? []);
  const order = ["low", "medium", "high"] as const;
  const middle = densities.map((value) => order.indexOf(value)).sort((a, b) => a - b)[Math.floor((densities.length - 1) / 2)];
  return {
    grounds: edges.map((edge) => edge.ground),
    tones,
    align: most(ads.map((ad) => ad.align), 0.6),
    upper: ads.length > 0 && ads.filter((ad) => ad.upper).length / ads.length >= 0.6,
    grid: ads.length > 0 && ads.filter((ad) => ad.grid).length / ads.length >= 0.6,
    picture: ads.length ? most(ads.map((ad) => ad.picture), 0.5) ?? "mixed" : null,
    density: densities.length ? order[middle] : null,
    notes: seen?.notes ?? "",
    signature,
    readAt,
  };
}

/**
 * What each ad of a new set stands on: the grounds the brand's own ads use, in the same shares, the most used first and
 * no two alike side by side where that can be helped. Null where its own ad is a photo edge to edge: the layout decides.
 */
export function houseGrounds(house: HouseStyle, count: number): (Ground | null)[] {
  const kinds: HouseGround[] = ["page", "full", "dark", "photo"];
  const total = house.grounds.length;
  if (!total || count <= 0) return [];
  const exact = kinds.map((kind) => ({ kind, exact: (house.grounds.filter((ground) => ground === kind).length / total) * count }));
  const shares = exact.map((item) => ({ ...item, n: Math.floor(item.exact) }));
  let left = count - shares.reduce((sum, item) => sum + item.n, 0);
  // The slots left over go to the largest remainders; where those tie, to the ground more of its ads stand on.
  const rest = (item: { exact: number; n: number }) => Math.round((item.exact - item.n) * 1e6);
  for (const item of [...shares].sort((a, b) => rest(b) - rest(a) || b.exact - a.exact)) {
    if (left <= 0) break;
    item.n += 1;
    left -= 1;
  }
  const out: (Ground | null)[] = [];
  const pool = shares.filter((item) => item.n > 0).sort((a, b) => b.n - a.n || kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
  let last: HouseGround | null = null;
  while (out.length < count) {
    const next = pool.filter((item) => item.n > 0).sort((a, b) => Number(a.kind === last) - Number(b.kind === last) || b.n - a.n)[0];
    if (!next) break;
    next.n -= 1;
    last = next.kind;
    out.push(next.kind === "photo" ? null : next.kind);
  }
  return out;
}

const GROUND_WORD: Record<HouseGround, string> = { page: "light", full: "colour", dark: "dark", photo: "photo" };
const PICTURE_WORD: Record<NonNullable<HouseStyle["picture"]>, string> = { "product-ui": "product screens", photography: "photos", illustration: "illustrations", none: "type alone", mixed: "mixed pictures" };

/** The style in a few plain words, for the person: "6 ads: 4 dark, 2 light · product screens · few words". */
export function houseSummary(house: HouseStyle): string {
  const counts = (["dark", "page", "full", "photo"] as const).map((kind) => ({ kind, n: house.grounds.filter((ground) => ground === kind).length })).filter((item) => item.n > 0).sort((a, b) => b.n - a.n);
  const total = house.grounds.length;
  const grounds = counts.length === 1 ? `all ${GROUND_WORD[counts[0].kind]}` : counts.map((item) => `${item.n} ${GROUND_WORD[item.kind]}`).join(", ");
  const words = house.density === "low" ? "few words" : house.density === "high" ? "a lot of text" : null;
  return [`${total} ${total === 1 ? "ad" : "ads"}: ${grounds}`, house.picture ? PICTURE_WORD[house.picture] : null, house.upper ? "capitals" : null, words].filter(Boolean).join(" · ");
}

/** What the planner is told, so the set keeps the look. */
export function houseLine(house: HouseStyle): string {
  const shows = house.picture && house.picture !== "mixed" ? ` They mostly show ${PICTURE_WORD[house.picture]}.` : "";
  return `The brand's own ads have a look the new ones keep.${house.notes ? ` ${house.notes.replace(/[.\s]+$/, "")}.` : ""}${shows}`;
}

/** What the writer is told about length, where the brand's ads are clearly spare or clearly full. */
export function houseWords(house: HouseStyle): string | null {
  if (house.density === "low") return "The brand's own ads carry few words: keep every line short, and the body to a few words.";
  return house.density === "high" ? "The brand's own ads carry a lot of text: the body may use its full length." : null;
}
