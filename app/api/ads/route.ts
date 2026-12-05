import { NextResponse } from "next/server";
import { hdrReason } from "@/lib/hdr";
import { mediaTypeFor, safeFilename, saveLocalMedia, saveRemoteMedia } from "@/lib/media";
import { loadAds, saveAd, StoreError } from "@/lib/store";
import { supabaseConfigured } from "@/lib/auth";
import type { Ad } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function readBody(request: Request): Promise<{ patch: Partial<Ad>; file: File | null }> {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    return { patch: (await request.json()) as Partial<Ad>, file: null };
  }
  const form = await request.formData();
  const raw = String(form.get("ad") || "{}");
  const file = form.get("file");
  return {
    patch: JSON.parse(raw) as Partial<Ad>,
    file: file instanceof File && file.size > 0 ? file : null,
  };
}

export async function POST(request: Request) {
  try {
    const { patch, file } = await readBody(request);
    if (!file) throw new StoreError("Choose a creative file.");
    if (file.size > 80 * 1024 * 1024) throw new StoreError("File is larger than 80MB.", 413);
    const key = safeFilename(file.name);
    const bytes = Buffer.from(await file.arrayBuffer());
    const hdr = hdrReason(bytes, key);
    if (hdr) throw new StoreError(`HDR creative (${hdr}). Upload a standard-range file.`);
    let stored = false;
    try {
      await saveLocalMedia(key, bytes);
      stored = true;
    } catch {
      stored = false;
    }
    if (supabaseConfigured()) {
      await saveRemoteMedia(key, bytes);
      stored = true;
    }
    if (!stored) throw new StoreError("Could not store the file. Set SUPABASE_SERVICE_ROLE_KEY or run locally.", 503);
    const guessed = mediaTypeFor(key);
    const ad = await saveAd(
      {
        ...patch,
        id: `own-${Date.now().toString(36)}`,
        storageKey: key,
        sourceFile: key,
        mediaAvailable: true,
        mediaType: guessed.mediaType,
        format: patch.format || guessed.format,
        source: patch.source || "added in Brandkin",
        sourceOrigin: patch.sourceOrigin || "own_collection",
      },
      true,
    );
    return NextResponse.json({ ad });
  } catch (error) {
    const status = error instanceof StoreError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Could not add the ad.";
    return NextResponse.json({ error: message }, { status });
  }
}

export async function GET() {
  const { ads, mode } = await loadAds();
  return NextResponse.json({ mode, ads: ads.length });
}
