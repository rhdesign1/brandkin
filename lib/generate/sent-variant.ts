import { readVariant } from "@/lib/generate/history";
import type { GeneratedVariant } from "@/lib/generate/types";

const line = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");

/** An ad a browser sends back to be drawn or checked, with every part read anew. Null when it is not one. */
export function sentVariant(value: unknown): GeneratedVariant | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const format = (raw.format ?? {}) as { id?: unknown };
  const formats = Array.isArray(raw.formats) ? (raw.formats as { id?: unknown }[]) : [];
  const headline = line(raw.headline, 400);
  if (!headline.trim()) return null;
  return readVariant({
    id: line(raw.id, 80).replace(/[^\w-]/g, "") || "ad",
    headline,
    body: line(raw.body, 600),
    cta: line(raw.cta, 60),
    archetypeNo: typeof raw.archetypeNo === "number" ? raw.archetypeNo : null,
    output: { ...raw, formatId: format?.id, formatIds: formats.map((item) => item?.id) },
  });
}
