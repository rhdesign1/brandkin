import { NextResponse } from "next/server";
import { currentActor } from "@/lib/actor";
import { supabaseConfigured } from "@/lib/auth";
import { mediaTypeFor, safeFilename, saveLocalMedia, saveRemoteMedia } from "@/lib/media";
import { capabilities } from "@/lib/plan";
import { getAd, loadAds, saveAd, StoreError } from "@/lib/store";
import type { Ad } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await currentActor())) return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  const { id } = await context.params;
  const ad = await getAd(id);
  if (!ad) return NextResponse.json({ error: "Ad not found." }, { status: 404 });
  return NextResponse.json({ ad });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await currentActor();
    if (!actor || !capabilities(actor.plan).inbox) {
      return NextResponse.json({ error: "Admin plan is required." }, { status: 403 });
    }
    const { id } = await context.params;
    const existing = await getAd(id);
    if (!existing) throw new StoreError("Ad not found.", 404);
    const type = request.headers.get("content-type") || "";
    let patch: Partial<Ad> = {};
    let file: File | null = null;
    if (type.includes("application/json")) {
      patch = (await request.json()) as Partial<Ad>;
    } else {
      const form = await request.formData();
      patch = JSON.parse(String(form.get("ad") || "{}")) as Partial<Ad>;
      const uploaded = form.get("file");
      file = uploaded instanceof File && uploaded.size > 0 ? uploaded : null;
    }
    if (file) {
      if (file.size > 80 * 1024 * 1024) throw new StoreError("File is larger than 80MB.", 413);
      const key = safeFilename(file.name);
      const bytes = Buffer.from(await file.arrayBuffer());
      try {
        await saveLocalMedia(key, bytes);
      } catch {
        if (!supabaseConfigured()) throw new StoreError("Could not store the file.", 503);
      }
      if (supabaseConfigured()) await saveRemoteMedia(key, bytes);
      const guessed = mediaTypeFor(key);
      patch = { ...patch, storageKey: key, sourceFile: key, mediaAvailable: true, mediaType: guessed.mediaType };
    }
    const ad = await saveAd({ ...existing, ...patch, id }, false);
    const { ads } = await loadAds();
    const next = ads
      .filter((item) => item.reviewStatus === "untagged" && item.id !== ad.id)
      .sort((a, b) => a.id.localeCompare(b.id))
      .find((item) => item.id > ad.id);
    const fallback = ads.filter((item) => item.reviewStatus === "untagged" && item.id !== ad.id).sort((a, b) => a.id.localeCompare(b.id))[0];
    return NextResponse.json({ ad, nextId: next?.id ?? fallback?.id ?? null });
  } catch (error) {
    const status = error instanceof StoreError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Could not save.";
    return NextResponse.json({ error: message }, { status });
  }
}
