import { NextResponse } from "next/server";
import sharp from "sharp";
import { readThumb, saveThumb, thumbId } from "@/lib/thumb-cache";
import { readLocalMedia, safeFilename, signedMediaUrl } from "@/lib/media";
import { tooMany } from "@/lib/rate-limit";
import { sessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MARK = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="28"><text x="0" y="20" fill="#ffffff" fill-opacity="0.7" font-size="14" font-family="Arial, Helvetica, sans-serif">Adkin</text></svg>`,
);

function caller(request: Request, userId: string): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${userId}:${ip}`;
}

function thumbWidth(request: Request): number {
  const raw = Number(new URL(request.url).searchParams.get("w"));
  if (!Number.isFinite(raw)) return 480;
  return Math.min(960, Math.max(160, Math.round(raw)));
}

async function sourceBytes(objectKey: string, width: number): Promise<Buffer | null> {
  const local = await readLocalMedia(objectKey);
  if (local) return local;
  const transformed = await signedMediaUrl(objectKey, 120, width);
  const full = transformed ? null : await signedMediaUrl(objectKey, 60);
  const remoteUrl = transformed || full;
  if (!remoteUrl) return null;
  const remote = await fetch(remoteUrl);
  if (!remote.ok) {
    if (!transformed) return null;
    const fallback = await signedMediaUrl(objectKey, 60);
    if (!fallback) return null;
    const again = await fetch(fallback);
    if (!again.ok) return null;
    return Buffer.from(await again.arrayBuffer());
  }
  const type = remote.headers.get("content-type") ?? "";
  if (type.startsWith("video/")) return null;
  return Buffer.from(await remote.arrayBuffer());
}

export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const userId = await sessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  const { key } = await context.params;
  const objectKey = safeFilename(decodeURIComponent(key));
  if (objectKey.endsWith(".mp4") || objectKey.endsWith(".webm") || objectKey.endsWith(".mov")) {
    return NextResponse.json({ error: "Video previews are not generated." }, { status: 415 });
  }
  const width = thumbWidth(request);
  const format = (request.headers.get("accept") || "").includes("image/avif") ? "avif" : "webp";
  const id = thumbId(objectKey, width, format);
  const headers = {
    "Content-Type": format === "avif" ? "image/avif" : "image/webp",
    "Cache-Control": "private, max-age=86400, stale-while-revalidate=604800",
    ETag: `"${id}"`,
    Vary: "Accept",
  };
  if (request.headers.get("if-none-match") === `"${id}"`) {
    return new NextResponse(null, { status: 304, headers });
  }
  const cached = await readThumb(id);
  if (cached) return new NextResponse(new Uint8Array(cached), { headers });
  if (tooMany(`preview:${caller(request, userId)}`, 120, 60_000)) {
    return NextResponse.json({ error: "Too many media requests." }, { status: 429 });
  }
  const input = await sourceBytes(objectKey, width);
  if (!input) return NextResponse.json({ error: "Creative is not in local media or the ads bucket." }, { status: 404 });
  try {
    const pipeline = sharp(input, { failOn: "none", animated: false })
      .rotate()
      .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
      .composite([{ input: MARK, gravity: "southeast" }]);
    const bytes = format === "avif"
      ? await pipeline.avif({ quality: 50 }).toBuffer()
      : await pipeline.webp({ quality: 68 }).toBuffer();
    await saveThumb(id, bytes);
    return new NextResponse(new Uint8Array(bytes), { headers });
  } catch {
    return NextResponse.json({ error: "Preview could not be made." }, { status: 415 });
  }
}
