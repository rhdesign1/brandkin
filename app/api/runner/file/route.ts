import sharp from "sharp";
import { ownerPrefix } from "@/lib/brand-assets";
import { contentTypeFor, readStoredMedia, safeFilename } from "@/lib/media";
import { runnerUser } from "@/lib/runner";
import { loadAds } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** A picture the tester may look at: one the evaluation or a run of the tester's account made, or a library ad. */
export async function GET(request: Request) {
  const userId = await runnerUser(request.headers);
  if (!userId) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const key = url.searchParams.get("key") ?? "";
  if (!key || safeFilename(key) !== key) return new Response("Not found", { status: 404 });
  const own = key.startsWith(ownerPrefix(userId));
  if (!own && !(await loadAds()).ads.some((ad) => ad.storageKey === key)) return new Response("Not found", { status: 404 });
  const bytes = await readStoredMedia(key);
  if (!bytes) return new Response("Not found", { status: 404 });
  const width = Math.min(2000, Math.max(0, Math.round(Number(url.searchParams.get("w")) || 0)));
  if (!width) return new Response(new Uint8Array(bytes), { headers: { "content-type": contentTypeFor(key), "cache-control": "no-store" } });
  const small = await sharp(bytes).resize({ width, withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer();
  return new Response(new Uint8Array(small), { headers: { "content-type": "image/jpeg", "cache-control": "no-store" } });
}
