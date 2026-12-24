import { generationActor } from "@/lib/generate/access";
import { sentVariant } from "@/lib/generate/sent-variant";
import { runKit } from "@/lib/generate/store";
import { AD_FORMATS } from "@/lib/generate/types";
import { tooMany } from "@/lib/rate-limit";
import { adSpec } from "@/lib/render/design";
import { drawAd } from "@/lib/render/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** One ad in one size as a file: the picture, or the page it is made of with fonts and pictures inside. */
export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { variant?: unknown; formatId?: unknown; type?: unknown; kit?: unknown };
  const variant = sentVariant(body.variant);
  const size = AD_FORMATS.find((format) => format.id === body.formatId);
  if (!variant || !size) return Response.json({ error: "There is no ad to export." }, { status: 400 });
  if (tooMany(`export:${actor.userId}`, 60, 10 * 60_000)) return Response.json({ error: "That is a lot of files at once. Try again in a few minutes." }, { status: 429 });
  const html = body.type === "html";
  try {
    const drawn = await drawAd({ spec: adSpec(variant, await runKit(actor.userId, body.kit)), size, userId: actor.userId, title: variant.headline });
    const headers = { "cache-control": "no-store", "x-missing-fonts": encodeURIComponent(drawn.missingFonts.join(", ")) };
    return html
      ? new Response(drawn.html, { headers: { ...headers, "content-type": "text/html; charset=utf-8" } })
      : new Response(new Uint8Array(drawn.png), { headers: { ...headers, "content-type": "image/png" } });
  } catch (error) {
    console.error("[export] failed:", error);
    return Response.json({ error: "The file could not be made just now. Try again." }, { status: 502 });
  }
}
