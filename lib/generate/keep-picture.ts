import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { ownerPrefix } from "@/lib/brand-assets";
import { supabaseConfigured } from "@/lib/auth";
import { saveLocalMedia, saveRemoteMedia } from "@/lib/media";

/**
 * A model hands a picture over as megabytes of text. It goes into the person's own private files as a JPEG, and the ad keeps
 * its short address, which the browser, Recents and the log can all hold. When it cannot be stored the ad keeps the picture itself.
 */
export async function keepPicture(userId: string, url: string): Promise<string> {
  const data = url.match(/^data:image\/[a-z+.-]+;base64,(.+)$/i)?.[1];
  if (!data) return url;
  try {
    const bytes = await sharp(Buffer.from(data, "base64")).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    const key = `${ownerPrefix(userId)}picture-${randomUUID()}.jpg`;
    await (supabaseConfigured() ? saveRemoteMedia(key, bytes) : saveLocalMedia(key, bytes));
    return `/api/brand/assets/${key.split("/").map(encodeURIComponent).join("/")}`;
  } catch (error) {
    console.error("[picture] not stored:", error);
    return url;
  }
}
