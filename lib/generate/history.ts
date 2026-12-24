import { asAdIcons } from "@/lib/generate/ad-icons";
import { isAdLayout, layoutFor, planLayouts } from "@/lib/generate/layouts";
import { safeGradient } from "@/lib/generate/paint";
import { AD_FORMATS, formatById, type GeneratedVariant, type VariantReference } from "@/lib/generate/types";

/** A run as the generation log keeps it. */
export type HistoryRow = {
  id: string;
  brief: string;
  reference_ad_id: string | null;
  created_at: string;
  generation_variants: {
    id: string;
    slot: number;
    headline: string | null;
    body: string | null;
    cta: string | null;
    archetype_no: number | null;
    output: Record<string, unknown> | null;
  }[];
};

/** A past run, ready to go back into Recents. */
export type HistorySet = { generationId: string; title: string; at: number; variants: GeneratedVariant[] };

const text = (value: unknown) => (typeof value === "string" ? value : "");
const known = (formatId: string) => AD_FORMATS.some((format) => format.id === formatId);

function asReference(value: unknown): VariantReference | null {
  const ref = (value ?? {}) as Partial<VariantReference>;
  return text(ref.id) && text(ref.company) ? { id: text(ref.id), company: text(ref.company), thumb: text(ref.thumb), ...(text(ref.href) ? { href: text(ref.href) } : {}) } : null;
}

/** The brief in the person's words: the instructions Adkin adds around a library ad or a change stay out. */
export function historyTitle(brief: string, referenced: boolean): string {
  const asked = brief.match(/What the person asked for: ([\s\S]+?)\.?$/)?.[1];
  if (asked) return asked.trim().slice(0, 120);
  if ((referenced && !brief.trim()) || brief.startsWith("Write a new ad in the brand kit's voice")) return "Based on an ad you picked";
  return brief.split(" Change from the last round:")[0].trim().slice(0, 120) || "Ads in your brand";
}

export function historySets(rows: HistoryRow[]): HistorySet[] {
  return rows.flatMap((row) => {
    const saved = [...(row.generation_variants ?? [])].sort((a, b) => a.slot - b.slot);
    if (!saved.length) return [];
    // Runs logged before layouts were kept get the layouts the run would have planned from their archetypes.
    const planned = planLayouts(saved.map((item) => layoutFor(item.archetype_no)));
    const variants = saved.map((item, index): GeneratedVariant => {
      const output = item.output ?? {};
      const colors = (output.colors ?? {}) as Partial<GeneratedVariant["colors"]>;
      const ground = safeGradient(colors.ground);
      const formatId = text(output.formatId);
      const sizes = (Array.isArray(output.formatIds) ? output.formatIds : []).map(text).filter(known);
      return {
        id: item.id,
        logId: item.id,
        generationId: row.id,
        hook: "",
        archetypeNo: item.archetype_no ?? 1,
        archetype: text(output.archetype),
        format: known(formatId) ? formatById(formatId) : formatById("li-1-1"),
        ...(sizes.length > 1 ? { formats: sizes.map(formatById) } : {}),
        headline: item.headline ?? "",
        body: item.body ?? "",
        cta: item.cta ?? "",
        colors: {
          bg: text(colors.bg) || "#ffffff",
          fg: text(colors.fg) || "#111111",
          accent: text(colors.accent) || "#111111",
          ...(ground ? { ground, groundBase: text(colors.groundBase) || undefined, groundText: text(colors.groundText) || undefined } : {}),
        },
        imagePrompt: text(output.imagePrompt),
        imageUrl: text(output.imageUrl) || null,
        providers: { copy: "", image: "", ...(output.providers as Partial<GeneratedVariant["providers"]> | undefined) },
        layout: isAdLayout(output.layout) ? output.layout : planned[index],
        ...(asReference(output.basedOn) ? { basedOn: asReference(output.basedOn) } : {}),
        ...(text(output.quoteBy) ? { quoteBy: text(output.quoteBy) } : {}),
        ...(asAdIcons(output.icons).length ? { icons: asAdIcons(output.icons) } : {}),
      };
    });
    return [{ generationId: row.id, title: historyTitle(row.brief, Boolean(row.reference_ad_id)), at: Date.parse(row.created_at) || 0, variants }];
  });
}
