import { generationActor } from "@/lib/generate/access";
import { publicSiteUrl } from "@/lib/generate/scrape";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_BYTES = 8_000_000;

/** GET ?url= returns a picture of an ad (a logo on the brand's own site) that its server does not let a browser read, for the PNG export. */
export async function GET(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`ad-picture:${actor.userId}`, 60, 60_000)) return Response.json({ error: "Too many pictures. Try again in a minute." }, { status: 429 });
  const asked = new URL(request.url).searchParams.get("url") ?? "";
  const url = /^https?:/.test(asked) ? publicSiteUrl(asked) : null;
  // A brand's site has a name; a bare address could be a machine of the host's own network.
  if (!url || url.hostname.startsWith("[") || /^[\d.]+$/.test(url.hostname)) return Response.json({ error: "Not a picture address." }, { status: 400 });
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
    const type = response.headers.get("content-type")?.split(";")[0].trim() ?? "";
    if (!response.ok || !type.startsWith("image/") || Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("Not a picture");
    const body = await response.arrayBuffer();
    if (body.byteLength > MAX_BYTES) throw new Error("Too large");
    return new Response(body, {
      headers: {
        "content-type": type,
        "cache-control": "private, max-age=300",
        // An SVG from another site must never run as a page of ours.
        "content-security-policy": "default-src 'none'; sandbox",
        "x-content-type-options": "nosniff",
        "content-disposition": "attachment",
      },
    });
  } catch {
    return Response.json({ error: "That picture could not be read." }, { status: 502 });
  }
}
