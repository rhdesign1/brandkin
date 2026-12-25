import { extractBrandKitOnce } from "@/lib/generate/extract";
import { publicSiteUrl } from "@/lib/generate/scrape";
import { runnerUser } from "@/lib/runner";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * For the tester: a real company's site read the way onboarding reads a brand, to test the generator on a brand whose
 * business can be checked. It answers with the kit and saves nothing, so the person's own brand is untouched.
 */
export async function POST(request: Request) {
  const userId = await runnerUser(request.headers);
  if (!userId) return new Response("Not found", { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { website?: unknown };
  const website = typeof body.website === "string" ? publicSiteUrl(body.website.trim())?.toString() : null;
  if (!website) return Response.json({ error: "A public website address is required." }, { status: 400 });
  try {
    return Response.json({ kit: await extractBrandKitOnce(website, null) });
  } catch (error) {
    console.error("[runner kit]", error);
    return Response.json({ error: error instanceof Error ? error.message.slice(0, 300) : "The site could not be read." }, { status: 500 });
  }
}
