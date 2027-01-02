import { generationActor } from "@/lib/generate/access";
import { sentVariant } from "@/lib/generate/sent-variant";
import { runKit } from "@/lib/generate/store";
import { AD_FORMATS } from "@/lib/generate/types";
import { tooMany } from "@/lib/rate-limit";
import { adSpec } from "@/lib/render/design";
import { drawAd, layerAd } from "@/lib/render/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** One ad in one size as a file: the picture, layers for Figma, or the page it is made of with fonts and pictures inside. */
export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { variant?: unknown; formatId?: unknown; type?: unknown; kit?: unknown };
  const variant = sentVariant(body.variant);
  const size = AD_FORMATS.find((format) => format.id === body.formatId);
  if (!variant || !size) return Response.json({ error: "There is no ad to export." }, { status: 400 });
  if (tooMany(`export:${actor.userId}`, 60, 10 * 60_000)) return Response.json({ error: "That is a lot of files at once. Try again in a few minutes." }, { status: 429 });
  try {
    const ad = { spec: adSpec(variant, await runKit(actor.userId, body.kit)), size, userId: actor.userId, title: variant.headline };
    const file = (content: BodyInit, type: string, missingFonts: string[]) => new Response(content, { headers: { "cache-control": "no-store", "content-type": type, "x-missing-fonts": encodeURIComponent(missingFonts.join(", ")) } });
    if (body.type === "svg") {
      const { svg, missingFonts } = await layerAd(ad);
      return file(svg, "image/svg+xml; charset=utf-8", missingFonts);
    }
    const { html, png, missingFonts } = await drawAd(ad);
    return body.type === "html" ? file(html, "text/html; charset=utf-8", missingFonts) : file(new Uint8Array(png), "image/png", missingFonts);
  } catch (error) {
    console.error("[export] failed:", error);
    return Response.json({ error: "The file could not be made just now. Try again." }, { status: 502 });
  }
}
