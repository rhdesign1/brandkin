import { composeText } from "@/lib/generate/providers";
import { facetOf } from "@/lib/taxonomy";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import type { RadarAd, RadarStructure } from "@/lib/radar/types";

/**
 * Remix takes only the structure of a competitor's ad: archetype, hook type, layout, text density,
 * CTA type and a general visual approach. The model reading the ad is told to give codes and a
 * description free of the brand, its wording and its numbers, and the result is checked again here,
 * so nothing of the original can reach the generator (the rule of lib/generate/references.ts).
 */

function codes(facet: string): string[] {
  return (facetOf(facet)?.values ?? []).map((value) => value.code);
}

function pick(value: unknown, allowed: string[]): string | null {
  return typeof value === "string" && allowed.includes(value) ? value : null;
}

/** A description is kept only when it names none of the ad's own words, numbers or brand. */
export function cleanDescription(value: unknown, ad: Pick<RadarAd, "company" | "headline" | "introText">): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!text || /\d/.test(text)) return null;
  const lower = text.toLowerCase();
  const brand = ad.company.toLowerCase().trim();
  if (brand && brand.length > 2 && lower.includes(brand)) return null;
  // Any run of four words taken from the ad's own copy means wording leaked through.
  const source = `${ad.headline ?? ""} ${ad.introText ?? ""}`.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (let i = 0; i + 4 <= source.length; i += 1) {
    if (lower.includes(source.slice(i, i + 4).join(" "))) return null;
  }
  return text;
}

/** Codes and description from the model's JSON, each checked against the taxonomy. */
export function readStructure(raw: unknown, ad: Pick<RadarAd, "company" | "headline" | "introText">): RadarStructure {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const archetype = Number(value.archetypeNo);
  return {
    archetypeNo: Number.isInteger(archetype) && ARCHETYPE_FULL[archetype] ? archetype : null,
    hookType: pick(value.hookType, codes("hook_type")),
    layout: pick(value.layout, codes("layout")),
    textDensity: pick(value.textDensity, codes("text_density")),
    ctaType: pick(value.ctaType, codes("cta_type")),
    visualDescription: cleanDescription(value.visualDescription, ad),
  };
}

/** Without a model: the format and the copy's shape give a rough structure. */
export function fallbackStructure(ad: Pick<RadarAd, "format" | "headline" | "introText">): RadarStructure {
  const headline = ad.headline ?? "";
  const hookType = /\?\s*$/.test(headline) ? "question" : /\d/.test(headline) ? "stat_number" : null;
  const layout = ad.format === "document" ? "document_cover" : ad.format === "video" ? "video_frame_other" : null;
  return {
    archetypeNo: /\d/.test(headline) ? 3 : null,
    hookType: hookType && codes("hook_type").includes(hookType) ? hookType : null,
    layout: layout && codes("layout").includes(layout) ? layout : null,
    textDensity: null,
    ctaType: null,
    visualDescription: null,
  };
}

const PROMPT = [
  "You classify the structure of one B2B ad so another company can write its own ad on the same skeleton.",
  "Return codes only from the lists given. Use null when unsure.",
  "visualDescription: one sentence on the visual approach in general terms (composition, kind of imagery, hierarchy).",
  "Never name the advertiser or its product, never quote or paraphrase its wording, never include any number.",
  'JSON only: {"archetypeNo":1,"hookType":"","layout":"","textDensity":"","ctaType":"","visualDescription":""}',
].join("\n");

export async function readAdStructure(ad: RadarAd): Promise<RadarStructure> {
  const archetypes = Object.entries(ARCHETYPE_FULL).map(([no, label]) => `${no} ${label}`).join("; ");
  const user = [
    `Archetypes: ${archetypes}`,
    `hookType codes: ${codes("hook_type").join(", ")}`,
    `layout codes: ${codes("layout").join(", ")}`,
    `textDensity codes: ${codes("text_density").join(", ")}`,
    `ctaType codes: ${codes("cta_type").join(", ")}`,
    "",
    `Format: ${ad.format}`,
    ad.headline ? `Headline: ${ad.headline}` : "",
    ad.introText ? `Intro text: ${ad.introText.slice(0, 1200)}` : "",
    ad.cta ? `Button: ${ad.cta}` : "",
  ].filter(Boolean).join("\n");
  const composed = await composeText(PROMPT, user, { json: true, maxOutputTokens: 4096, timeoutMs: 40_000 }).catch(() => null);
  if (!composed?.text || composed.provider === "mock") return fallbackStructure(ad);
  try {
    const text = composed.text;
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const structure = readStructure(parsed, ad);
    const fallback = fallbackStructure(ad);
    return {
      ...structure,
      archetypeNo: structure.archetypeNo ?? fallback.archetypeNo,
      hookType: structure.hookType ?? fallback.hookType,
      layout: structure.layout ?? fallback.layout,
    };
  } catch {
    return fallbackStructure(ad);
  }
}
