import { supabaseConfigured } from "@/lib/auth";
import { copyModelId, providerStatus } from "@/lib/generate/providers";
import { supabaseRest } from "@/lib/supabase-rest";
import type { HistoryRow } from "@/lib/generate/history";
import type { BrandKit, GeneratedVariant } from "@/lib/generate/types";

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

export function generationModel(): { provider: string; model: string } {
  const status = providerStatus();
  const copyModel = copyModelId();
  const imageModel = status.image === "higgsfield"
    ? "higgsfield-ai/soul/v2/standard"
    : status.image === "gemini"
      ? (process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image")
      : "mock";
  return {
    provider: `copy:${status.copy}; image:${status.image}; critic:mock`,
    model: `copy:${copyModel}; image:${imageModel}`,
  };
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

export async function logVariant(generationId: string, slot: number, variant: GeneratedVariant): Promise<string | null> {
  if (!supabaseConfigured() || !isUuid(generationId)) return null;
  try {
    const { data } = await supabaseRest<{ id: string }[]>("generation_variants", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        generation_id: generationId,
        slot,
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
          score: variant.score,
          layout: variant.layout,
          formatId: variant.format.id,
          quoteBy: variant.quoteBy,
          icons: variant.icons,
        },
      }),
    });
    return data[0]?.id ?? null;
  } catch {
    return null;
  }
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
