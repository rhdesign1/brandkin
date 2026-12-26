import sharp from "sharp";
import { readStoredMedia } from "@/lib/media";

/** Small enough that the model sees it at the size it was sent, so its pixels are the picture's pixels. */
const LONG_EDGE = 1024;

export type Insets = { cropTop?: number | null; cropRight?: number | null; cropBottom?: number | null; cropLeft?: number | null };

/** An ad's picture without the empty border around it, as the library shows it. The first frame of a moving one. */
export async function adPicture(bytes: Buffer, insets: Insets = {}): Promise<{ bytes: Buffer; width: number; height: number }> {
  const { width = 0, height = 0 } = await sharp(bytes).metadata();
  const [top, right, bottom, left] = [insets.cropTop, insets.cropRight, insets.cropBottom, insets.cropLeft].map((value) => Math.max(0, Math.round(value ?? 0)));
  let image = sharp(bytes);
  if (width - left - right > 40 && height - top - bottom > 40) image = image.extract({ left, top, width: width - left - right, height: height - top - bottom });
  const { data, info } = await image
    .resize({ width: LONG_EDGE, height: LONG_EDGE, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { bytes: data, width: info.width, height: info.height };
}

export async function storedPicture(ad: { storageKey: string | null } & Insets): Promise<{ bytes: Buffer; width: number; height: number } | null> {
  const bytes = ad.storageKey ? await readStoredMedia(ad.storageKey) : null;
  return bytes ? adPicture(bytes, ad).catch(() => null) : null;
}
