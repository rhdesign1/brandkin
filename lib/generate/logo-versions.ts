import sharp from "sharp";
import { logoKey } from "@/lib/generate/ad-logo";
import { readLogo } from "@/lib/generate/logo-pixels";
import { publicSiteUrl } from "@/lib/generate/scrape";
import type { KitLogo } from "@/lib/generate/types";

const WIDTH = 480;
const HEIGHT = 240;
const MAX_BYTES = 6_000_000;

async function bytesOf(src: string): Promise<Buffer | null> {
  if (src.startsWith("data:")) {
    const [head, ...rest] = src.split(",");
    const body = rest.join(",");
    return head.includes(";base64") ? Buffer.from(body, "base64") : Buffer.from(decodeURIComponent(body));
  }
  const url = publicSiteUrl(src);
  if (!url || !/^https?:/.test(src)) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!response.ok) return null;
  const body = Buffer.from(await response.arrayBuffer());
  return body.length <= MAX_BYTES ? body : null;
}

/** Adds the versions of the logo for dark and for light grounds. A logo that cannot be read stays as it is. */
export async function withLogoVersions(logo: KitLogo): Promise<KitLogo> {
  const src = logo.primary ?? logo.icon;
  if (!src) return logo;
  try {
    const input = await bytesOf(src);
    if (!input) return logo;
    const image = sharp(input, { density: 300, limitInputPixels: 60_000_000 }).trim({ background: "#ffffff00", threshold: 6 });
    const { data, info } = await image.resize({ width: WIDTH, height: HEIGHT, fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const read = readLogo(data, info.width, info.height);
    if (!read) return logo;
    const png = async (pixels: Uint8ClampedArray) => {
      const out = await sharp(Buffer.from(pixels.buffer), { raw: { width: info.width, height: info.height, channels: 4 } }).png({ palette: true, colours: 32 }).toBuffer();
      return `data:image/png;base64,${out.toString("base64")}`;
    };
    return { ...logo, light: await png(read.light), dark: read.dark ? await png(read.dark) : null, madeFrom: logoKey(src) };
  } catch {
    return logo;
  }
}
