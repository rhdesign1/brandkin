import type { VisualStyle } from "@/lib/generate/types";

/** At most this many uploads are looked at; a handful already shows the style, more only costs. */
export const STYLE_IMAGE_LIMIT = 6;
/** Each upload is shrunk to this long edge in the browser before it is sent. */
export const STYLE_IMAGE_EDGE = 768;

export const STYLE_SYSTEM = [
  "You read the visual style of a company's own ads so new ads can match it.",
  "Describe only style: colour use, light or dark grounds, photography vs product UI vs illustration vs 3D, composition, density, typography feel, corner shapes, mood.",
  "Never quote the ads' text, numbers, names or claims. Never describe a specific person.",
  'Answer JSON: {"kind":"product-ui"|"photography"|"illustration"|"3d"|"mixed","notes":"one or two sentences, at most 280 characters"}.',
].join(" ");

export const STYLE_USER = "These are ads the company made before. What visual style do they share?";

const KINDS: VisualStyle["kind"][] = ["product-ui", "photography", "illustration", "3d", "mixed"];

/** Turn the model's answer into a style, or null when it is not usable. */
export function readStyleAnswer(raw: string | null): Pick<VisualStyle, "kind" | "notes"> | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as { kind?: unknown; notes?: unknown };
  const notes = typeof record.notes === "string" ? record.notes.replace(/\s+/g, " ").trim().slice(0, 280) : "";
  if (!notes) return null;
  const kind = KINDS.find((item) => item === record.kind) ?? "mixed";
  return { kind, notes };
}

/** The uploads' style leads; the website's notes stay behind it so the brand is still there. */
export function mergeStyle(visual: VisualStyle, read: Pick<VisualStyle, "kind" | "notes"> | null): VisualStyle {
  if (!read) return visual;
  const notes = [`Match the company's own ads: ${read.notes}`, visual.notes].filter(Boolean).join(" ").slice(0, 600);
  return { ...visual, kind: read.kind, notes };
}
