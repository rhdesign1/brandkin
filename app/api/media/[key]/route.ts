import { NextResponse } from "next/server";
import { contentTypeFor, readLocalMedia, safeFilename, signedMediaUrl } from "@/lib/media";
import { tooMany } from "@/lib/rate-limit";
import { sessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

function caller(request: Request, userId: string): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${userId}:${ip}`;
}

export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const userId = await sessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  if (tooMany(`media:${caller(request, userId)}`, 120, 60_000)) {
    return NextResponse.json({ error: "Too many media requests." }, { status: 429 });
  }
  const { key } = await context.params;
  const objectKey = safeFilename(decodeURIComponent(key));
  const local = await readLocalMedia(objectKey);
  if (local) {
    return new NextResponse(new Uint8Array(local), {
      headers: {
        "Content-Type": contentTypeFor(objectKey),
        "Cache-Control": "private, max-age=60",
      },
    });
  }
  const signed = await signedMediaUrl(objectKey);
  if (signed) return NextResponse.redirect(signed, { status: 302 });
  return NextResponse.json({ error: "Creative is not in local media or the ads bucket." }, { status: 404 });
}
