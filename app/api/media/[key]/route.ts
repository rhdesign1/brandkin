import { NextResponse } from "next/server";
import { contentTypeFor, readLocalMedia, safeFilename, signedMediaUrl } from "@/lib/media";
import { sessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  if (!(await sessionUserId())) {
    return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  }
  const { key } = await context.params;
  const objectKey = safeFilename(decodeURIComponent(key));
  const local = await readLocalMedia(objectKey);
  if (local) {
    return new NextResponse(new Uint8Array(local), {
      headers: {
        "Content-Type": contentTypeFor(objectKey),
        "Cache-Control": "private, max-age=3600",
      },
    });
  }
  const signed = await signedMediaUrl(objectKey);
  if (signed) return NextResponse.redirect(signed, { status: 302 });
  return NextResponse.json({ error: "Creative is not in local media or the ads bucket." }, { status: 404 });
}
