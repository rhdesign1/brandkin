import { NextResponse } from "next/server";
import { checkAsset, newAssetKey } from "@/lib/brand-assets";
import { signedInActor } from "@/lib/generate/access";
import type { BrandAssetKind } from "@/lib/generate/types";
import { signedUploadUrl } from "@/lib/media";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** POST { kind, mime, size } returns a key and a one-time upload URL. The browser sends the file there directly. */
export async function POST(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`brand-assets:${actor.userId}`, 60, 60_000)) {
    return NextResponse.json({ error: "Too many uploads. Try again in a minute." }, { status: 429 });
  }
  const body = (await request.json().catch(() => ({}))) as { kind?: BrandAssetKind; mime?: string; size?: number };
  const kind = body.kind as BrandAssetKind;
  const mime = String(body.mime ?? "");
  const problem = checkAsset(kind, mime, Number(body.size));
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const key = newAssetKey(actor.userId, kind, mime);
  const remote = await signedUploadUrl(key);
  if (remote) return NextResponse.json({ key, uploadUrl: remote, method: "storage" });
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
  }
  return NextResponse.json({ key, uploadUrl: `/api/brand/assets/local?key=${encodeURIComponent(key)}`, method: "local" });
}
