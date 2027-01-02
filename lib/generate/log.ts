import { supabaseConfigured } from "@/lib/auth";
import { copyModelId, imageModelId, providerStatus } from "@/lib/generate/providers";
import { supabaseRest } from "@/lib/supabase-rest";
import type { HistoryRow } from "@/lib/generate/history";
import type { AdCheck, BrandKit, GeneratedVariant } from "@/lib/generate/types";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return uuid.test(value);
}

function clipData(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("data:")) return `data-url:${value.length}`;
  return value.length > 500 ? `${value.slice(0, 500)}…` : value;
}

/** Brand kit as stored for a later training run. Screenshot bytes stay out of the row. */
export function kitSnapshot(kit: BrandKit | null): Record<string, unknown> {
  if (!kit) return {};
  return {
    name: kit.name,
    website: kit.website,
    source: kit.source,
    colors: kit.colors,
    fonts: kit.fonts,
    buttons: kit.buttons,
    logo: {
      primary: clipData(kit.logo.primary),
      light: clipData(kit.logo.light),
      dark: clipData(kit.logo.dark),
      icon: clipData(kit.logo.icon),
    },
    visual: {
      kind: kit.visual.kind,
      notes: kit.visual.notes,
      referenceCount: kit.visual.references.length,
    },
    voice: kit.voice,
    headlines: kit.headlines,
    ctas: kit.ctas,
    audience: kit.audience,
    category: kit.category,
    claims: kit.claims,
    proof: kit.proof,
  };
}

/** The models a run is about to ask. */
export function generationModel(): { provider: string; model: string } {
  const status = providerStatus();
  return usedModels([{ copy: status.copy, image: status.image }]);
}

/** The models behind these ads: the ones that answered, each named once. */
export function usedModels(made: { copy: string; image: string }[]): { provider: string; model: string } {
  const copy = [...new Set(made.map((item) => item.copy))];
  const image = [...new Set(made.map((item) => item.image))];
  return {
    provider: `copy:${copy.join("+")}; image:${image.join("+")}`,
    model: `copy:${copy.map((item) => copyModelId(process.env, item)).join("+")}; image:${image.map((item) => imageModelId(item)).join("+")}`,
  };
}

/** Once the ads are made, the run says which models really made them. */
export async function finishGeneration(generationId: string, made: { copy: string; image: string }[]): Promise<void> {
  if (!supabaseConfigured() || !isUuid(generationId) || !made.length) return;
  await supabaseRest(`generations?id=eq.${generationId}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(usedModels(made)),
  }).catch((error) => console.error("[log] models not kept:", error));
}

async function trainingAllowed(userId: string): Promise<boolean> {
  await supabaseRest("generation_preferences?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: userId }),
  }).catch(() => undefined);
  const { data } = await supabaseRest<{ training_allowed: boolean }[]>(
    `generation_preferences?user_id=eq.${encodeURIComponent(userId)}&select=training_allowed`,
  );
  return data[0]?.training_allowed === true;
}

export async function startGeneration(input: {
  userId: string;
  brief: string;
  referenceAdId: string | null;
  archetypeNo: number | null;
  hook: string | null;
  kit: BrandKit | null;
  prompt: string;
}): Promise<string | null> {
  if (!supabaseConfigured()) return null;
  try {
    const allowed = await trainingAllowed(input.userId);
    const models = generationModel();
    const { data } = await supabaseRest<{ id: string }[]>("generations", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: input.userId,
        brief: input.brief.slice(0, 4000),
        reference_ad_id: input.referenceAdId,
        archetype_no: input.archetypeNo,
        hook: input.hook,
        brand_kit: kitSnapshot(input.kit),
        provider: models.provider,
        model: models.model,
        prompt: input.prompt.slice(0, 8000),
        training_allowed: allowed,
      }),
    });
    return data[0]?.id ?? null;
  } catch {
    return null;
  }
}

/** An ad as its row keeps it. */
function rowOf(variant: GeneratedVariant, check?: AdCheck) {
  return {
    headline: variant.headline,
    body: variant.body,
    cta: variant.cta,
    archetype_no: variant.archetypeNo,
    image_prompt: variant.imagePrompt,
    output: {
      headline: variant.headline,
      body: variant.body,
      cta: variant.cta,
      archetype: variant.archetype,
      colors: variant.colors,
      imagePrompt: variant.imagePrompt,
      imageUrl: variant.imageUrl,
      providers: variant.providers,
      layout: variant.layout,
      formatId: variant.format.id,
      formatIds: variant.formats?.map((format) => format.id),
      basedOn: variant.basedOn ?? undefined,
      quoteBy: variant.quoteBy,
      icons: variant.icons,
      design: variant.design,
      lines: variant.lines,
      check,
    },
  };
}

export async function logVariant(generationId: string, slot: number, variant: GeneratedVariant): Promise<string | null> {
  if (!supabaseConfigured() || !isUuid(generationId)) return null;
  try {
    const { data } = await supabaseRest<{ id: string }[]>("generation_variants", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ generation_id: generationId, slot, ...rowOf(variant) }),
    });
    return data[0]?.id ?? null;
  } catch {
    return null;
  }
}

export type LoggedAd = { brief: string; headline: string | null; body: string | null; cta: string | null; archetypeNo: number | null; output: Record<string, unknown> | null };

/** One logged ad of this person, with what was asked for. */
export async function loggedAd(userId: string, generationId: string, variantId: string): Promise<LoggedAd | null> {
  if (!supabaseConfigured() || !isUuid(generationId) || !isUuid(variantId)) return null;
  const { data } = await supabaseRest<HistoryRow[]>(
    `generations?id=eq.${generationId}&user_id=eq.${encodeURIComponent(userId)}&generation_variants.id=eq.${variantId}&select=id,brief,generation_variants!inner(id,slot,headline,body,cta,archetype_no,output)`,
  );
  const [run] = data ?? [];
  const [ad] = run?.generation_variants ?? [];
  return ad ? { brief: run.brief ?? "", headline: ad.headline, body: ad.body, cta: ad.cta, archetypeNo: ad.archetype_no, output: ad.output } : null;
}

/** Keeps the ad as it is now, with what the check said. The ad was read through loggedAd, so it is this person's. */
export async function keepVariant(variantId: string, variant: GeneratedVariant, check?: AdCheck): Promise<boolean> {
  if (!supabaseConfigured() || !isUuid(variantId)) return false;
  return supabaseRest(`generation_variants?id=eq.${variantId}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(rowOf(variant, check)) })
    .then(() => true, (error) => {
      console.error("[log] ad not kept:", error);
      return false;
    });
}

/** The next free place in a run, or null when the run is not this person's. */
export async function nextSlot(userId: string, generationId: string): Promise<number | null> {
  if (!supabaseConfigured() || !isUuid(generationId)) return null;
  const { data } = await supabaseRest<{ generation_variants: { slot: number }[] }[]>(`generations?id=eq.${generationId}&user_id=eq.${encodeURIComponent(userId)}&select=id,generation_variants(slot)`);
  return data?.[0] ? Math.max(-1, ...data[0].generation_variants.map((item) => item.slot)) + 1 : null;
}

/** The person's latest runs with their ads, newest first. Empty when nothing is stored or the read fails. */
export async function loadHistory(userId: string, limit: number): Promise<HistoryRow[]> {
  if (!supabaseConfigured()) return [];
  try {
    const { data } = await supabaseRest<HistoryRow[]>(
      `generations?user_id=eq.${encodeURIComponent(userId)}&select=id,brief,reference_ad_id,created_at,generation_variants!inner(id,slot,headline,body,cta,archetype_no,output)&order=created_at.desc&limit=${limit}`,
    );
    return data ?? [];
  } catch {
    return [];
  }
}

export async function logEvent(input: {
  userId: string;
  generationId: string;
  variantId: string;
  kind: string;
  diff: Record<string, unknown> | null;
}): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const { data: generations } = await supabaseRest<{ user_id: string }[]>(
    `generations?id=eq.${input.generationId}&select=user_id`,
  );
  if (generations[0]?.user_id !== input.userId) return false;
  const { data: variants } = await supabaseRest<{ id: string }[]>(
    `generation_variants?id=eq.${input.variantId}&generation_id=eq.${input.generationId}&select=id`,
  );
  if (!variants[0]) return false;
  await supabaseRest("generation_events", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      generation_id: input.generationId,
      variant_id: input.variantId,
      user_id: input.userId,
      kind: input.kind,
      diff: input.diff,
    }),
  });
  return true;
}
