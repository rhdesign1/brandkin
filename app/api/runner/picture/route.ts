import sharp from "sharp";
import { generateSupportingImage, IMAGE_RATIOS, type ImageRatio } from "@/lib/generate/providers";
import { tooMany } from "@/lib/rate-limit";
import { runnerUser } from "@/lib/runner";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * For the tester: one picture from the picture model the ads use, for a prompt and a shape, so a kind of picture can be
 * tried before any ad is made with it. Each one is paid for, so only a few can be asked for in an hour. Nothing is kept.
 */
export async function POST(request: Request) {
  const userId = await runnerUser(request.headers);
  if (!userId) return new Response("Not found", { status: 404 });
  if (tooMany(`runner-picture:${userId}`, 12, 60 * 60_000)) return Response.json({ error: "Twelve pictures an hour." }, { status: 429 });
  const body = (await request.json().catch(() => ({}))) as { prompt?: unknown; ratio?: unknown };
  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 2400) : "";
  const ratio = IMAGE_RATIOS.includes(body.ratio as ImageRatio) ? (body.ratio as ImageRatio) : "4:5";
  if (prompt.length < 20) return Response.json({ error: "A prompt is required." }, { status: 400 });
  const made = await generateSupportingImage(prompt, ratio);
  if (!made.url) return Response.json({ error: "No picture came back." }, { status: 502 });
  const bytes = made.url.startsWith("data:")
    ? Buffer.from(made.url.slice(made.url.indexOf(",") + 1), "base64")
    : Buffer.from(await (await fetch(made.url, { signal: AbortSignal.timeout(30_000) })).arrayBuffer());
  // A 2K picture is too large to send back whole; this is as large as an ad shows it.
  const small = await sharp(bytes).resize({ width: 1620, withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(small), { headers: { "content-type": "image/jpeg", "cache-control": "no-store", "x-picture-by": made.provider } });
}
