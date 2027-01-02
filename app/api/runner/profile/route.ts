import { extractBrandKitOnce } from "@/lib/generate/extract";
import { fillProfile } from "@/lib/generate/fill-profile";
import { loadBrandKit } from "@/lib/generate/store";
import { runnerUser } from "@/lib/runner";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * For the tester: what reading the brand's site again would add to its profile. It answers with the filled profile and
 * saves nothing: the brand is the person's to change.
 */
export async function POST(request: Request) {
  const userId = await runnerUser(request.headers);
  if (!userId) return new Response("Not found", { status: 404 });
  const base = await loadBrandKit(userId).catch(() => null);
  if (!base?.website) return Response.json({ error: "The brand has no website to read." }, { status: 400 });
  try {
    const fresh = await extractBrandKitOnce(base.website, base.figmaUrl);
    const { kit, filled } = fillProfile(base, fresh);
    return Response.json({ filled, notes: fresh.notes, kit });
  } catch (error) {
    console.error("[profile]", error);
    return Response.json({ error: error instanceof Error ? error.message.slice(0, 300) : "The site could not be read." }, { status: 500 });
  }
}
