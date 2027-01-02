import { lookup } from "node:dns/promises";
import { NextResponse } from "next/server";
import { signedInActor } from "@/lib/generate/access";
import { publicSiteUrl } from "@/lib/generate/scrape";
import type { SiteCheck } from "@/lib/welcome/site-address";

export const dynamic = "force-dynamic";

/**
 * Does this address lead anywhere? Asked before a site is read, so a typo is caught on the first step of the setup
 * and not after the person has answered everything else. Only the name is looked up; nothing is fetched from the site.
 */
export async function GET(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  const url = publicSiteUrl(new URL(request.url).searchParams.get("website") ?? "");
  if (!url) return NextResponse.json({ ok: false, reason: "invalid" } satisfies SiteCheck);
  try {
    await Promise.race([
      lookup(url.hostname),
      new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("slow"), { code: "SLOW" })), 4000)),
    ]);
    return NextResponse.json({ ok: true } satisfies SiteCheck);
  } catch (error) {
    const code = (error as { code?: string }).code;
    // Only a name that does not exist is a no. A lookup that was slow or failed for another reason does not hold the person up: the reading itself will say.
    if (code === "ENOTFOUND" || code === "ENODATA") return NextResponse.json({ ok: false, reason: "not-found" } satisfies SiteCheck);
    return NextResponse.json({ ok: true } satisfies SiteCheck);
  }
}
