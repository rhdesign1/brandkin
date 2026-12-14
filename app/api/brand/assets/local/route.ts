import { NextResponse } from "next/server";
import { ownsAsset } from "@/lib/brand-assets";
import { signedInActor } from "@/lib/generate/access";
import { saveLocalMedia } from "@/lib/media";

export const dynamic = "force-dynamic";

/** Development only: stands in for the storage upload URL when Supabase is not configured. */
export async function PUT(request: Request) {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Not available." }, { status: 404 });
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!ownsAsset(actor.userId, key)) return NextResponse.json({ error: "Not your file." }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form ? [...form.values()].find((value) => value instanceof Blob) : null;
  if (!(file instanceof Blob)) return NextResponse.json({ error: "No file." }, { status: 400 });
  await saveLocalMedia(key, Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ ok: true });
}
