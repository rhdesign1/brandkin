import { generationActor } from "@/lib/generate/access";
import { readImagesJson, type InlineImage } from "@/lib/generate/providers";
import { readStyleAnswer, readUploadAnswer, STYLE_IMAGE_LIMIT, STYLE_SYSTEM, STYLE_USER } from "@/lib/generate/style-read";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** A shrunk JPEG is well under this; anything bigger was not shrunk and is skipped. */
const MAX_IMAGE_CHARS = 600_000;

function readImages(value: unknown): InlineImage[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is InlineImage => Boolean(item) && typeof item.mime === "string" && typeof item.data === "string")
    .filter((item) => /^image\/(jpeg|png|webp)$/.test(item.mime) && item.data.length <= MAX_IMAGE_CHARS)
    .slice(0, STYLE_IMAGE_LIMIT);
}

/** Read the ads a person uploaded: their shared style, and how each is built. Answers {style: null, ads: []} when there is nothing to read or no model. */
export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { images?: unknown };
  const images = readImages(body.images);
  if (!images.length) return Response.json({ style: null, ads: [] });
  const answer = await readImagesJson(STYLE_SYSTEM, STYLE_USER, images).catch(() => null);
  return Response.json({ style: readStyleAnswer(answer), ads: readUploadAnswer(answer) });
}
