import { publicSiteUrl } from "@/lib/generate/scrape";
import { runnerUser } from "@/lib/runner";
import { scanVisuals } from "@/lib/visuals/scan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * For the tester: the pictures of a real company's site that its ads could show, found and sorted the way a brand's own
 * will be. The files are kept in the tester's folder; no brand is changed.
 */
export async function POST(request: Request) {
  const userId = await runnerUser(request.headers);
  if (!userId) return new Response("Not found", { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { website?: unknown; company?: unknown; summary?: unknown };
  const website = typeof body.website === "string" ? publicSiteUrl(body.website.trim())?.toString() : null;
  if (!website) return Response.json({ error: "A public website address is required." }, { status: 400 });
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  try {
    return Response.json(await scanVisuals(website, userId, { company: text(body.company, 80), summary: text(body.summary, 400) }));
  } catch (error) {
    console.error("[runner visuals]", error);
    return Response.json({ error: error instanceof Error ? error.message.slice(0, 300) : "The site could not be read." }, { status: 500 });
  }
}
