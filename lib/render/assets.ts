import sharp from "sharp";
import { assetKey } from "@/lib/asset-src";
import { ownsAsset } from "@/lib/brand-assets";
import { evalFile } from "@/lib/eval/files";
import { faceFits, familyNames, fontUrls } from "@/lib/generate/font-face";
import { cleanFamily, fallbackFamily, googleFamily, googleSheets, isSystemFont } from "@/lib/generate/font-stack";
import { uploadedFaces } from "@/lib/generate/font-files";
import { logoKey } from "@/lib/generate/ad-logo";
import { publicSiteUrl } from "@/lib/generate/scrape";
import type { KitFont } from "@/lib/generate/types";
import { contentTypeFor, readStoredMedia } from "@/lib/media";
import type { AdSpec } from "@/lib/render/design";

/*
 * Everything an exported ad needs, read on the server and put inside the page, which then has no network at all. A picture
 * comes from the person's own files or from a public address; a font from the brand's site, from Google, or from an upload.
 */

const MAX_BYTES = 12_000_000;
const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** A public address, never a machine of the host's own network: a brand's site has a name, not a bare number. */
function publicUrl(raw: string): URL | null {
  const url = /^https?:/.test(raw) ? publicSiteUrl(raw) : null;
  return url && !url.hostname.startsWith("[") && !/^[\d.]+$/.test(url.hostname) ? url : null;
}

async function readPublic(raw: string, accept: RegExp): Promise<{ bytes: Buffer; type: string } | null> {
  const url = publicUrl(raw);
  if (!url) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error", headers: { "User-Agent": CHROME } }).catch(() => null);
  const type = response?.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!response?.ok || !accept.test(type) || Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  return bytes.byteLength > MAX_BYTES ? null : { bytes, type };
}

const dataUrl = (bytes: Buffer, type: string) => `data:${type};base64,${bytes.toString("base64")}`;

/** One picture as a data URL, or null when it cannot be read or is not this person's. */
export async function readPicture(userId: string, src: string): Promise<string | null> {
  if (src.startsWith("data:")) return src;
  const key = assetKey(src);
  if (key !== null) {
    const bytes = ownsAsset(userId, key) ? await readStoredMedia(key).catch(() => null) : await evalFile(key);
    if (!bytes) return null;
    const type = contentTypeFor(key);
    if (type === "image/svg+xml") return dataUrl(bytes, type);
    return sharp(bytes).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).toBuffer({ resolveWithObject: true })
      .then(({ data, info }) => dataUrl(data, `image/${info.format === "jpg" ? "jpeg" : info.format}`)).catch(() => null);
  }
  const found = await readPublic(src, /^image\//);
  return found && dataUrl(found.bytes, found.type);
}

/** The ad with its pictures inside it. What could not be read is left out and named. */
export async function withPictures(spec: AdSpec, userId: string, read = readPicture): Promise<{ spec: AdSpec; lost: string[] }> {
  const lost: string[] = [];
  const get = async (src: string | null | undefined, what: string) => {
    if (!src) return null;
    const data = await read(userId, src).catch(() => null);
    if (!data) lost.push(what);
    return data;
  };
  const { logo } = spec.brand;
  // The light and dark versions count only while they were drawn from this very logo.
  const current = logo?.madeFrom && logo.madeFrom === logoKey(logo.primary ?? logo.icon ?? "");
  const [image, screen, person, partner, customers, primary, light, dark, icon] = await Promise.all([
    get(spec.image, "picture"), get(spec.media.screen?.src, "screenshot"), get(spec.media.person, "portrait"), get(spec.media.partner, "partner logo"),
    Promise.all((spec.media.customers ?? []).map((src) => get(src, "customer logo"))),
    get(logo?.primary, "logo"), get(logo?.light, "logo"), get(logo?.dark, "logo"), get(logo?.icon, "icon"),
  ]);
  return {
    lost: [...new Set(lost)],
    spec: {
      ...spec,
      image,
      media: {
        ...(spec.media.screen && screen ? { screen: { ...spec.media.screen, src: screen } } : {}),
        ...(person ? { person } : {}), ...(partner ? { partner } : {}),
        ...(customers.some(Boolean) ? { customers: customers.filter((src) => src !== null) } : {}),
        // What says how the picture is shown goes with it: the point that stays in view, and whether it carries the words bare.
        ...(spec.media.focal ? { focal: spec.media.focal } : {}),
        ...(spec.media.plain ? { plain: spec.media.plain } : {}),
      },
      brand: { ...spec.brand, logo: logo && { ...logo, primary, light, dark, icon, ...(current ? { madeFrom: logoKey(primary ?? icon ?? "") } : {}) } },
    },
  };
}

export type FontFile = { family: string; weight: string; style: string; src: string; range: string };

/** The @font-face rules of a stylesheet that this text needs. */
export function facesFor(css: string, base: string, families: string[], weight: number, text: string): FontFile[] {
  const wanted = families.map((name) => name.toLowerCase());
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].flatMap(([, rule]) => {
    const value = (name: string) => rule.match(new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;]+)`, "i"))?.[1].trim() ?? "";
    const [family] = familyNames(value("font-family"));
    const face = { weight: value("font-weight") || "400", unicodeRange: value("unicode-range") };
    const style = value("font-style") || "normal";
    const [url] = fontUrls(rule.slice(rule.search(/src\s*:/i)));
    if (!family || !wanted.includes(family) || style !== "normal" || !url || !faceFits({ weight, text }, face)) return [];
    try {
      return [{ family, weight: /^[\d\s]+$|^normal$|^bold$/.test(face.weight) ? face.weight : "400", style: "normal", src: url.startsWith("data:") ? url : new URL(url, base).href, range: /^[u+0-9a-f?,\s-]+$/i.test(face.unicodeRange) ? face.unicodeRange : "" }];
    } catch {
      return [];
    }
  });
}

const known = new Map<string, Promise<string | null>>();
/** Font files and stylesheets hardly change: one server keeps those it has read. */
function once(key: string, read: () => Promise<string | null>): Promise<string | null> {
  const seen = known.get(key);
  if (seen) return seen;
  if (known.size > 60) known.clear();
  const reading = read().catch(() => null);
  known.set(key, reading);
  void reading.then((value) => { if (value === null) known.delete(key); });
  return reading;
}

const sheet = (href: string) => once(href, async () => (await readPublic(href, /css|text|octet-stream/))?.bytes.toString("utf8") ?? null);
const file = (href: string) => (href.startsWith("data:font") || href.startsWith("data:application") ? Promise.resolve(href) : once(href, async () => {
  const found = await readPublic(href, /font|octet-stream|woff|binary/);
  return found && dataUrl(found.bytes, /woff2/i.test(href) || found.type === "font/woff2" ? "font/woff2" : /woff/i.test(href) ? "font/woff" : "font/ttf");
}));

async function filesOf(font: Pick<KitFont, "family" | "weight" | "cssUrl">, text: string): Promise<FontFile[]> {
  const names = [cleanFamily(font.family), googleFamily(cleanFamily(font.family))];
  for (const href of font.cssUrl ? [font.cssUrl, ...googleSheets(font.family, font.weight)] : googleSheets(font.family, font.weight)) {
    const css = await sheet(href);
    const faces = css ? facesFor(css, href, names, font.weight, text) : [];
    const files = await Promise.all(faces.slice(0, 14).map(async (face) => ({ ...face, src: await file(face.src) })));
    const read = files.filter((face): face is FontFile => face.src !== null);
    if (read.length) return read;
  }
  return [];
}

/** The files the person uploaded for the ad's fonts. A file that cannot be read is left out, and the font is then looked for elsewhere. */
async function uploadedFiles(spec: AdSpec, userId: string): Promise<FontFile[]> {
  const faces = uploadedFaces([spec.brand.display, spec.brand.text].filter((font) => font !== null));
  const read = await Promise.all(faces.map(async ({ family, weight, src }): Promise<FontFile | null> => {
    const key = assetKey(src);
    const bytes = key !== null && ownsAsset(userId, key) ? await readStoredMedia(key).catch(() => null) : null;
    return bytes && key ? { family: family.toLowerCase(), weight, style: "normal", src: dataUrl(bytes, contentTypeFor(key)), range: "" } : null;
  }));
  return read.filter((face) => face !== null);
}

/** The fonts of an ad as @font-face rules with the files inside, and the brand's fonts nobody has a file of. */
export async function fontCss(spec: AdSpec, text: string, userId: string): Promise<{ css: string; missing: string[] }> {
  const all = `${text}${text.toUpperCase()}`;
  const fonts = [spec.brand.display, spec.brand.text].filter((font) => font !== null).filter((font, index, list) => list.findIndex((item) => item.family === font.family && item.weight === font.weight) === index);
  const missing: string[] = [];
  const uploaded = await uploadedFiles(spec, userId);
  const own = await Promise.all(fonts.map(async (font) => {
    const files = uploaded.filter((face) => face.family === cleanFamily(font.family).toLowerCase());
    if (files.length) return files;
    if (isSystemFont(font.family)) return [];
    const found = await filesOf(font, all);
    if (!found.length) missing.push(font.family);
    return found;
  }));
  const standIns = [...new Set(["Inter", ...fonts.map((font) => fallbackFamily(font.family))])].filter((family) => !own.flat().some((face) => face.family === family.toLowerCase()));
  const other = await Promise.all(standIns.map((family) => filesOf({ family, weight: 500, cssUrl: null }, all)));
  const rules = [...own, ...other].flat().map((face) => `@font-face{font-family:"${cleanFamily(face.family)}";font-weight:${face.weight};font-style:normal;src:url(${face.src});${face.range ? `unicode-range:${face.range};` : ""}}`);
  return { css: [...new Set(rules)].join("\n"), missing: [...new Set(missing)] };
}
