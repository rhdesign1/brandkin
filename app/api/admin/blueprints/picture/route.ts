import { currentActor } from "@/lib/actor";
import { storedPicture } from "@/lib/blueprint/picture";
import { capabilities } from "@/lib/plan";
import { getAd } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** An ad exactly as the model saw it, so the boxes drawn over it land where the model put them. */
export async function GET(request: Request) {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) return new Response("Not found", { status: 404 });
  const ad = await getAd(new URL(request.url).searchParams.get("id") ?? "");
  const picture = ad && (await storedPicture(ad));
  if (!picture) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(picture.bytes), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=86400" } });
}
