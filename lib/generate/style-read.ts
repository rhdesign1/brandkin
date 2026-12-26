import type { ReferenceAd } from "@/lib/generate/references";
import { familyOf } from "@/lib/render/families";
import type { VisualStyle } from "@/lib/generate/types";
import { ARCHETYPE_FULL, facetOf } from "@/lib/taxonomy";

/** At most this many uploads are looked at; a handful already shows the style, more only costs. */
export const STYLE_IMAGE_LIMIT = 6;
/** Each upload is shrunk to this long edge in the browser before it is sent. */
export const STYLE_IMAGE_EDGE = 768;

const codes = (facet: string) => (facetOf(facet)?.values ?? []).map((value) => value.code);

export const STYLE_SYSTEM = [
  "You read the ads a person uploaded: the visual style they share, and how each one is built, so new ads can match them.",
  "Describe only style: colour use, light or dark grounds, photography vs product UI vs illustration vs 3D, composition, density, typography feel, corner shapes, mood.",
  "Never quote the ads' text, numbers, names or claims. Never describe a specific person.",
  `For each ad, in the order given, pick codes from these lists, null when unsure. archetypeNo: ${Object.entries(ARCHETYPE_FULL).map(([no, label]) => `${no} ${label}`).join("; ")}. layout: ${codes("layout").join(", ")}. hookType: ${codes("hook_type").join(", ")}. textDensity: ${codes("text_density").join(", ")}. look: one general sentence on composition and imagery.`,
  'Answer JSON: {"kind":"product-ui"|"photography"|"illustration"|"3d"|"mixed","notes":"one or two sentences, at most 280 characters","ads":[{"archetypeNo":1,"layout":"","hookType":"","textDensity":"","look":""}]}.',
].join(" ");

export const STYLE_USER = "These are the uploaded ads. What visual style do they share, and how is each one built?";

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

/** How one uploaded ad is built, in the library's codes. */
export type UploadedAd = Pick<ReferenceAd, "archetypeNo" | "layout" | "hookType" | "textDensity" | "visualDescription">;

/** Codes from the lists and a look without numbers or quoted words; anything else is dropped. An ad with neither type nor layout is no reference. */
export function readUploads(value: unknown): UploadedAd[] {
  const pick = (item: unknown, facet: string) => (typeof item === "string" && codes(facet).includes(item) ? item : null);
  return (Array.isArray(value) ? value : []).slice(0, STYLE_IMAGE_LIMIT).flatMap((item): UploadedAd[] => {
    const row = (item ?? {}) as Record<string, unknown>;
    const type = Number(row.archetypeNo);
    const look = typeof (row.look ?? row.visualDescription) === "string" ? String(row.look ?? row.visualDescription).replace(/\s+/g, " ").trim().slice(0, 300) : "";
    const ad = {
      archetypeNo: ARCHETYPE_FULL[type] ? type : null,
      layout: pick(row.layout, "layout"),
      hookType: pick(row.hookType, "hook_type"),
      textDensity: pick(row.textDensity, "text_density"),
      visualDescription: look && !/\d|["“”]/.test(look) ? look : null,
    };
    return ad.archetypeNo != null || ad.layout ? [ad] : [];
  });
}

export function readUploadAnswer(raw: string | null): UploadedAd[] {
  try {
    return readUploads((JSON.parse((raw ?? "null").replace(/^```(?:json)?\s*|\s*```$/g, "")) as { ads?: unknown } | null)?.ads);
  } catch {
    return [];
  }
}

/** An uploaded ad as something to build on. It has no page to link to, so the new ads do not name it. */
export function uploadReference(ad: UploadedAd, index: number): ReferenceAd {
  const built = { archetypeNo: ad.archetypeNo, layout: ad.layout };
  return { ...ad, family: familyOf(built), built, id: `upload-${index + 1}`, company: "", storageKey: null, ctaType: null, offerType: null, funnelStage: null, headlineWords: null, usesNumber: ad.archetypeNo === 3 };
}

/** The style as the browser sends it back with a run. */
export function readStyle(value: unknown): Pick<VisualStyle, "kind" | "notes"> | null {
  return value && typeof value === "object" ? readStyleAnswer(JSON.stringify(value)) : null;
}

/** The uploads' style leads; the website's notes stay behind it so the brand is still there. */
export function mergeStyle(visual: VisualStyle, read: Pick<VisualStyle, "kind" | "notes"> | null): VisualStyle {
  if (!read) return visual;
  const notes = [`Match the company's own ads: ${read.notes}`, visual.notes].filter(Boolean).join(" ").slice(0, 600);
  return { ...visual, kind: read.kind, notes };
}
