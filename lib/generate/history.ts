import { asAdIcons } from "@/lib/generate/ad-icons";
import { layoutsThen, type AdLayout } from "@/lib/generate/layouts";
import { asDesign, asFamily, asPicture } from "@/lib/render/design";
import { safeGradient } from "@/lib/generate/paint";
import { AD_FORMATS, formatById, type AdCheck, type GeneratedVariant, type VariantReference } from "@/lib/generate/types";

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

/** One ad as it was logged, or as a browser sends it back for a file: every part checked, nothing taken as it is. */
export function readVariant(saved: { id: string; generationId?: string; headline: string | null; body: string | null; cta: string | null; archetypeNo: number | null; output: Record<string, unknown> | null; layout?: AdLayout }): GeneratedVariant {
  const output = saved.output ?? {};
  const colors = (output.colors ?? {}) as Partial<GeneratedVariant["colors"]>;
  const ground = safeGradient(colors.ground);
  const formatId = text(output.formatId);
  const sizes = (Array.isArray(output.formatIds) ? output.formatIds : []).map(text).filter(known);
  const design = asDesign(output.design);
  const reference = asReference(output.basedOn);
  const icons = asAdIcons(output.icons);
  const lines = (Array.isArray(output.lines) ? output.lines : []).map((line) => text(line).slice(0, 200)).filter(Boolean).slice(0, 6);
  const hex = (value: unknown, fallback: string) => (/^#[0-9a-f]{6}$/i.test(text(value)) ? text(value) : fallback);
  return {
    id: saved.id,
    logId: saved.id,
    ...(saved.generationId ? { generationId: saved.generationId } : {}),
    hook: "",
    archetypeNo: saved.archetypeNo ?? 1,
    archetype: text(output.archetype),
    format: known(formatId) ? formatById(formatId) : formatById("li-1-1"),
    ...(sizes.length > 1 ? { formats: sizes.map(formatById) } : {}),
    headline: saved.headline ?? "",
    body: saved.body ?? "",
    cta: saved.cta ?? "",
    colors: {
      bg: hex(colors.bg, "#ffffff"),
      fg: hex(colors.fg, "#111111"),
      accent: hex(colors.accent, "#111111"),
      ...(ground ? { ground, groundBase: hex(colors.groundBase, "#111111"), groundText: hex(colors.groundText, "#ffffff") } : {}),
    },
    imagePrompt: text(output.imagePrompt),
    imageUrl: asPicture(output.imageUrl),
    providers: { copy: "", image: "", ...(output.providers as Partial<GeneratedVariant["providers"]> | undefined) },
    ...(design ? { design, layout: design.family } : { layout: asFamily(output.layout) ?? saved.layout }),
    ...(reference ? { basedOn: reference } : {}),
    ...(text(output.quoteBy) ? { quoteBy: text(output.quoteBy) } : {}),
    ...(icons.length ? { icons } : {}),
    ...(lines.length ? { lines } : {}),
  };
}

type Saved = HistoryRow["generation_variants"][number];
const checkOf = (item: Saved) => (item.output?.check ?? null) as Partial<AdCheck> | null;

/** The ads of a run that were shown: the ones that passed the check, or the best one where none did. */
function shownOf(saved: Saved[]): Saved[] {
  const passed = saved.filter((item) => checkOf(item)?.passed !== false);
  return passed.length ? passed : [...saved].sort((a, b) => (checkOf(b)?.score ?? 0) - (checkOf(a)?.score ?? 0)).slice(0, 1);
}

export function historySets(rows: HistoryRow[]): HistorySet[] {
  return rows.flatMap((row) => {
    const saved = shownOf([...(row.generation_variants ?? [])].sort((a, b) => a.slot - b.slot));
    if (!saved.length) return [];
    // Runs logged before layouts were kept get the layouts the run would have planned from their archetypes.
    const planned = layoutsThen(saved.map((item) => item.archetype_no));
    const variants = saved.map((item, index) => readVariant({ id: item.id, generationId: row.id, headline: item.headline, body: item.body, cta: item.cta, archetypeNo: item.archetype_no, output: item.output, layout: planned[index] }));
    return [{ generationId: row.id, title: historyTitle(row.brief, Boolean(row.reference_ad_id)), at: Date.parse(row.created_at) || 0, variants }];
  });
}
