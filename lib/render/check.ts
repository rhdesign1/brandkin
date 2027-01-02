import sharp from "sharp";
import { contrast } from "@/lib/generate/kit-shape";
import type { AdSpec } from "@/lib/render/design";
import { FAMILIES } from "@/lib/render/families";
import type { SeenAd, SeenText } from "@/lib/render/fit";
import { safeInsets } from "@/lib/render/zones";

export type IssueCode = "overflow" | "contrast" | "small_text" | "picture" | "logo" | "font" | "safe_zone" | "missing" | "number" | "name" | "copied" | "quote";
export type Issue = { code: IssueCode; message: string; /** Must be put right before the ad is shown. */ blocking: boolean };

type Size = { width: number; height: number };

/** Sizes at 1080 px wide. A source line and a name over a message may be smaller than reading text. */
const LEAST: Record<string, number> = { source: 22, name: 22, attribution: 24, eyebrow: 26 };
const READING = 28;
/** Large text needs 3 to 1, reading text 4.5 to 1. An ad is seen at about a third of its size, so "large" starts higher here. */
const LARGE = 52;

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

function ink(color: string): string | null {
  const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map(Number);
  return [r, g, b].every(Number.isFinite) ? hex(r, g, b) : null;
}

/** How a text stands out from what is behind it: the contrast nine tenths of its area reach. */
async function textContrast(bare: Buffer, text: SeenText, size: Size): Promise<number | null> {
  const color = ink(text.color);
  // A button's own edge lies on the first and last row of its text's box, half blended with what the button stands on.
  // Those rows are left out: they are not what the words are read against.
  const edge = text.rect.h >= 16 ? 2 : 0;
  const left = Math.max(0, Math.floor(text.rect.x));
  const top = Math.max(0, Math.floor(text.rect.y) + edge);
  const width = Math.min(size.width - left, Math.ceil(text.rect.w));
  const height = Math.min(size.height - top, Math.ceil(text.rect.h) - 2 * edge);
  if (!color || width < 4 || height < 4) return null;
  const { data, info } = await sharp(bare).extract({ left, top, width, height }).removeAlpha().resize(24, 12, { fit: "fill", kernel: "cubic" }).raw().toBuffer({ resolveWithObject: true });
  const found: number[] = [];
  for (let at = 0; at < data.length; at += info.channels) found.push(contrast(color, hex(data[at], data[at + 1], data[at + 2])));
  return found.sort((a, b) => a - b)[Math.floor(found.length * 0.1)];
}

/** What code can tell about a drawn ad. What it says and shows is judged elsewhere. */
export async function checkAd(input: { seen: SeenAd; bare: Buffer; spec: AdSpec; size: Size; lost: string[]; missingFonts: string[] }): Promise<Issue[]> {
  const { seen, size, spec } = input;
  const issues: Issue[] = [];
  const add = (code: IssueCode, message: string, blocking = true) => issues.push({ code, message, blocking });
  const at1080 = (px: number) => (px * 1080) / size.width;

  if (seen.over) add("overflow", "The text does not fit its place.");
  // In the followed ad's places the main line may have been brought down to fit. Too small, it leads nothing: the family's own layout is better.
  if (seen.drawn === "zones") {
    const main = seen.texts.find((text) => text.role === (spec.family === "stat" ? "stat" : spec.family === "quote" ? "quote" : "headline"));
    if (main && at1080(main.size) < (spec.family === "stat" ? 170 : spec.family === "quote" ? 40 : 50)) add("overflow", "The main line is too small in the layout of the ad it follows.");
  }
  for (const what of [...new Set(seen.broken)]) add(what === "logo" ? "logo" : "picture", `The ${what} did not load.`);
  // What was lost on the way is not drawn at all. The brand's name stands in for its logo, and a portrait or one customer of many can be missed.
  for (const what of input.lost.filter((item) => item !== "icon")) add(what === "logo" ? "logo" : "picture", `The ${what} could not be read.`, what === "partner logo" || (what === "customer logo" && (spec.media.customers?.length ?? 0) < 3));
  if (!seen.logo.shown) add("logo", "Neither the brand's logo nor its name is on the ad.", Boolean(spec.brand.logo || spec.brand.name));
  for (const font of input.missingFonts) add("font", `${font} has no font file, so a similar font is used.`, false);
  if (FAMILIES[spec.family].cta && !spec.cta.trim()) add("missing", "The button has no text.", false);

  const small = seen.texts.find((text) => at1080(text.size) < (LEAST[text.role] ?? READING) - 0.6);
  if (small) add("small_text", `“${small.text.slice(0, 40)}” is smaller than people can read on a phone.`);

  const safe = safeInsets(size.width, size.height);
  // A large figure is moved a little to the left, so that its stem and not its box lines up.
  const edge = 0.02 * size.width;
  const outside = seen.texts.find((text) => text.rect.x < safe.side - edge || text.rect.x + text.rect.w > size.width - safe.side + edge || text.rect.y < safe.top - 2 || text.rect.y + text.rect.h > size.height - safe.bottom + 2);
  if (outside) add("safe_zone", `“${outside.text.slice(0, 40)}” sits where the app covers the ad.`);

  const contrasts = await Promise.all(seen.texts.map(async (text) => ({ text, value: await textContrast(input.bare, text, size) })));
  const weak = contrasts.find(({ text, value }) => value !== null && value < (at1080(text.size) >= LARGE ? 3 : 4.5) - 0.05);
  if (weak) add("contrast", `“${weak.text.text.slice(0, 40)}” is hard to read on its background (${weak.value?.toFixed(1)} to 1).`);
  return issues;
}
