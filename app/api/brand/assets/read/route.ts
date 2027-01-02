import { NextResponse } from "next/server";
import { ownsAsset } from "@/lib/brand-assets";
import { signedInActor } from "@/lib/generate/access";
import { readDocumentJson } from "@/lib/generate/providers";
import { coerceBusiness, type ManualReading } from "@/lib/generate/types";
import { readStoredMedia } from "@/lib/media";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MANUAL_PROMPT = [
  "You read a company's brand manual (brand guidelines) for an ad generator.",
  "Report only what the document says. Leave a field empty when the manual does not cover it.",
  'JSON only: {"summary":"two sentences on the brand as the manual describes it","voice":"tone of voice rules in one or two sentences",',
  '"dos":["rules for ads and copy: what to do"],"donts":["what never to do"],"colors":["#hex name"],"fonts":["family and where it is used"]}',
  "At most 8 dos, 8 donts, 10 colors and 6 fonts.",
].join("\n");

/** POST { key, name } reads a brand manual PDF the person uploaded and returns what it says. */
export async function POST(request: Request) {
  const actor = await signedInActor();
  if ("error" in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`manual-read:${actor.userId}`, 6, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }
  const body = (await request.json().catch(() => ({}))) as { key?: string; name?: string };
  const key = String(body.key ?? "");
  if (!ownsAsset(actor.userId, key) || !key.endsWith(".pdf")) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const bytes = await readStoredMedia(key);
  if (!bytes) return NextResponse.json({ error: "The file is not stored yet." }, { status: 404 });
  const answer = await readDocumentJson(MANUAL_PROMPT, "Read this brand manual.", bytes, "application/pdf", String(body.name ?? "Brand manual")).catch(() => null);
  if (!answer) {
    return NextResponse.json({ manual: null, error: process.env.GEMINI_API_KEY ? "The manual could not be read." : "Reading a manual needs GEMINI_API_KEY." });
  }
  try {
    const parsed = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1)) as Partial<ManualReading>;
    const manual = coerceBusiness({ manual: { ...parsed, key } }).manual;
    return NextResponse.json({ manual });
  } catch {
    return NextResponse.json({ manual: null, error: "The manual could not be read." });
  }
}
