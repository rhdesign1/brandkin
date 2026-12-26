import { NextResponse } from "next/server";
import { ownsAsset } from "@/lib/brand-assets";
import { signedInActor } from "@/lib/generate/access";
import { contentTypeFor, readLocalMedia, readStoredMedia, signedMediaUrl } from "@/lib/media";

export const dynamic = "force-dynamic";

/** Serves one of the person's own brand files. Other people's keys are refused. */
export async function GET(_request: Request, context: { params: Promise<{ key: string[] }> }) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const { key: parts } = await context.params;
  const key = parts.map((part) => decodeURIComponent(part)).join("/");
  if (!ownsAsset(actor.userId, key)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  // A font goes out from here: a licensed file gets no address of its own, and a browser would refuse one from elsewhere.
  const local = contentTypeFor(key).startsWith("font/") ? await readStoredMedia(key) : await readLocalMedia(key);
  if (local) {
    return new NextResponse(new Uint8Array(local), {
      headers: {
        "Content-Type": contentTypeFor(key),
        "Cache-Control": "private, max-age=300",
        "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const signed = await signedMediaUrl(key, 600);
  if (signed) return NextResponse.redirect(signed, { status: 302 });
  return NextResponse.json({ error: "Not found." }, { status: 404 });
}
