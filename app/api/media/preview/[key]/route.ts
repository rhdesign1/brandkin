import { NextResponse } from "next/server";
import sharp from "sharp";
import { readLocalMedia, safeFilename, signedMediaUrl } from "@/lib/media";
import { tooMany } from "@/lib/rate-limit";
import { sessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

const MAX_EDGE = 800;
const MARK = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="28"><text x="0" y="20" fill="#ffffff" fill-opacity="0.7" font-size="14" font-family="Arial, Helvetica, sans-serif">Brandkin</text></svg>`,
);

function caller(request: Request, userId: string): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${userId}:${ip}`;
}

export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const userId = await sessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  if (tooMany(`preview:${caller(request, userId)}`, 120, 60_000)) {
    return NextResponse.json({ error: "Too many media requests." }, { status: 429 });
  }
  const { key } = await context.params;
  const objectKey = safeFilename(decodeURIComponent(key));
  const local = await readLocalMedia(objectKey);
  let input: Buffer | null = local;
  if (!input) {
    const signed = await signedMediaUrl(objectKey, 60);
    if (!signed) return NextResponse.json({ error: "Creative is not in local media or the ads bucket." }, { status: 404 });
    const remote = await fetch(signed);
    if (!remote.ok) return NextResponse.json({ error: "Creative is not in local media or the ads bucket." }, { status: 404 });
    const type = remote.headers.get("content-type") ?? "";
    if (type.startsWith("video/")) return NextResponse.json({ error: "Video previews are not generated." }, { status: 415 });
    input = Buffer.from(await remote.arrayBuffer());
  }
  if (objectKey.endsWith(".mp4") || objectKey.endsWith(".webm") || objectKey.endsWith(".mov")) {
    return NextResponse.json({ error: "Video previews are not generated." }, { status: 415 });
  }
  try {
    const webp = await sharp(input, { failOn: "none", animated: false })
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .composite([{ input: MARK, gravity: "southeast" }])
      .webp({ quality: 72 })
      .toBuffer();
    return new NextResponse(new Uint8Array(webp), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Preview could not be made." }, { status: 415 });
  }
}
