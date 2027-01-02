import { docxText } from "@/lib/brief/docx";
import { parseBrief } from "@/lib/brief/parse";
import { generationActor } from "@/lib/generate/access";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

/** A brief is text and tables. Past this it is something else. */
const MAX_BYTES = 12 * 1024 * 1024;

const kindOf = (file: File): "word" | "text" | "pdf" | null => {
  const name = file.name.toLowerCase();
  if (name.endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "word";
  if (/\.(txt|md|markdown)$/.test(name) || file.type.startsWith("text/")) return "text";
  if (name.endsWith(".pdf") || file.type === "application/pdf") return "pdf";
  return null;
};

/**
 * Reads a creative brief a person added: the ads it asks for with their words, its rules and the customers' words it allows.
 * Everything that comes back is cut out of the document as it is. No model reads it, so nothing in it can be reworded, and
 * reading costs nothing.
 */
export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  if (tooMany(`brief:${actor.userId}`, 20, 60_000)) return Response.json({ error: "That was a lot of documents at once. Try again in a minute." }, { status: 429 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Add a document to read." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "This document is over 12 MB. A brief is usually far smaller: save it without its pictures, or paste its text." }, { status: 413 });
  const kind = kindOf(file);
  if (kind === "pdf") return Response.json({ error: "A brief as a PDF cannot be read yet. Add it as a Word file (.docx) or as text." }, { status: 415 });
  if (!kind) return Response.json({ error: "Add the brief as a Word file (.docx) or as text (.txt, .md)." }, { status: 415 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = kind === "word" ? docxText(bytes) : new TextDecoder("utf-8").decode(bytes);
  if (!text.trim()) return Response.json({ error: "This document could not be opened. Save it again as a Word file (.docx) and add it once more." }, { status: 422 });
  const brief = parseBrief(text.slice(0, 400_000));
  if (!brief.ads.length) {
    return Response.json({ error: "No ads were found in this document. A brief is read where each ad has its parts named: the text on the image, the headline, the caption and the button." }, { status: 422 });
  }
  return Response.json({ name: file.name.slice(0, 120), brief });
}
