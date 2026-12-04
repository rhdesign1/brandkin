import raw from "@/data/taxonomy.json";

export type FacetValue = {
  code: string;
  label_en: string;
  label_cs?: string;
  definition?: string | null;
};

export type Facet = {
  code: string;
  kind: "single" | "multi";
  column: string;
  label_en: string;
  label_cs?: string;
  group: string;
  help?: string;
  max_select: number | null;
  values: FacetValue[];
};

type TaxonomyFile = {
  version: string;
  archetypes: { no: number; name: string; note: string | null }[];
  formats: string[];
  source_origins: string[];
  review_status: string[];
  facets: Facet[];
};

export const taxonomy = raw as TaxonomyFile;

export const ARCHETYPE_EN: Record<number, string> = {
  1: "Outcome scene",
  2: "Before / after",
  3: "Number with a source",
  4: "Customer quote",
  5: "Large UI detail",
  6: "Comparison",
  7: "Problem and its cost",
  8: "Operator view",
  9: "Feature checklist",
  10: "Announcement",
  11: "Typographic manifesto",
  12: "Native post",
  13: "Partnership / brand proof",
};

export const ARCHETYPE_NOTE: Record<number, string> = {
  1: "A customer message, a reply, or a result on screen.",
  2: "The old state against the new one.",
  3: "A number, ideally with its source visible.",
  4: "A named person, with role and company.",
  5: "One readable piece of the product, large enough to parse.",
  6: "Us against an alternative, often a named competitor.",
  7: "The problem and what it costs.",
  8: "A persona or operator speaking.",
  9: "A list of capabilities.",
  10: "Launch, news, event, ebook, or webinar.",
  11: "The line is the layout.",
  12: "Looks like an organic LinkedIn post.",
  13: "Logo lockup, partner, analyst, or a customer brand used as proof.",
};

const valueLabels = new Map<string, string>();
const facetByCode = new Map<string, Facet>();
for (const facet of taxonomy.facets) {
  facetByCode.set(facet.code, facet);
  for (const value of facet.values) {
    valueLabels.set(`${facet.code}:${value.code}`, value.label_en);
  }
}

export function facetOf(code: string): Facet | undefined {
  return facetByCode.get(code);
}

export function valueLabel(facet: string, code: string): string {
  if (facet === "archetype") return ARCHETYPE_EN[Number(code)] ?? code;
  if (facet === "format") return code.charAt(0).toUpperCase() + code.slice(1);
  return valueLabels.get(`${facet}:${code}`) ?? code;
}

export function archetypeLabel(no: number | null | undefined): string {
  if (no == null) return "Untagged";
  return ARCHETYPE_EN[no] ?? `Archetype ${no}`;
}

export const FORMATS = taxonomy.formats;
export const SOURCE_ORIGINS = taxonomy.source_origins;
export const REVIEW_STATUSES = taxonomy.review_status;
export const PLATFORMS = ["LinkedIn", "Meta", "other"] as const;
