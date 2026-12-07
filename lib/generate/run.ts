import { anthropicText, higgsfieldImage, providerStatus } from "@/lib/generate/providers";
import { palette } from "@/lib/generate/templates";
import type { AdFormat, BrandKit, GeneratedVariant, HookIdea } from "@/lib/generate/types";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

const ARCHETYPES = [1, 4, 3, 10, 7];

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i += 1) value = (value * 33 + text.charCodeAt(i)) >>> 0;
  return value;
}

export function mockHooks(brief: string, kit: BrandKit | null): HookIdea[] {
  const name = kit?.name || "your product";
  const lines = [
    `Stop doing ${name} the slow way`,
    `${name}, without the scramble`,
    `The number ${name} customers repeat`,
    `What changed after ${name}`,
    `A quieter way to run ${name}`,
  ];
  return lines.slice(0, 4).map((hook, index) => {
    const archetypeNo = ARCHETYPES[index] ?? 1;
    return {
      id: `hook-${index + 1}`,
      hook: brief.trim() ? `${hook}` : hook,
      archetypeNo,
      archetype: ARCHETYPE_FULL[archetypeNo] ?? "Outcome",
      example: index % 2 === 0 ? { company: "Mews", hook: "The hotel system that stays out of the way." } : { company: "Linear", hook: "Issue tracking for the way you ship." },
    };
  });
}

export async function suggestHooks(brief: string, kit: BrandKit | null): Promise<{ ideas: HookIdea[]; provider: string }> {
  const fallback = mockHooks(brief, kit);
  const text = await anthropicText(
    "You write B2B ad hooks. Return JSON only: {\"ideas\":[{\"hook\":\"\",\"archetypeNo\":1}]}. archetypeNo is 1, 3, 4, 7, or 10. No markdown.",
    `Brand: ${kit?.name ?? "unknown"}. Voice: ${kit?.voice ?? ""}. Brief: ${brief}`,
  ).catch(() => null);
  if (!text) return { ideas: fallback, provider: "mock" };
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { ideas?: { hook: string; archetypeNo: number }[] };
    const ideas = (parsed.ideas ?? []).slice(0, 5).map((item, index) => ({
      id: `hook-${index + 1}`,
      hook: String(item.hook || fallback[index]?.hook || "A clearer offer"),
      archetypeNo: ARCHETYPES.includes(item.archetypeNo) ? item.archetypeNo : (ARCHETYPES[index] ?? 1),
      archetype: ARCHETYPE_FULL[item.archetypeNo] ?? ARCHETYPE_FULL[ARCHETYPES[index] ?? 1] ?? "Outcome",
      example: fallback[index]?.example ?? null,
    }));
    return { ideas: ideas.length ? ideas : fallback, provider: "anthropic" };
  } catch {
    return { ideas: fallback, provider: "mock" };
  }
}

function mockCopy(hook: string, kit: BrandKit | null, index: number): { headline: string; body: string; cta: string } {
  const name = kit?.name || "the product";
  const headlines = [hook, `${name} keeps the work in one place`, `See ${name} on a real account`];
  return {
    headline: headlines[index % headlines.length] ?? hook,
    body: kit?.voice || "Show the outcome in one concrete scene. Leave the decoration out.",
    cta: index % 2 === 0 ? "See the product" : "Book a walkthrough",
  };
}

export async function* eachVariant(input: {
  brief: string;
  hook: HookIdea;
  format: AdFormat;
  kit: BrandKit | null;
  count?: number;
  direction?: string;
  runId?: string;
}): AsyncGenerator<GeneratedVariant> {
  const count = Math.min(8, Math.max(1, input.count ?? 4));
  const status = providerStatus();
  const runId = input.runId || Date.now().toString(36);
  for (let index = 0; index < count; index += 1) {
    const archetypeNo = input.direction?.includes("stat") ? 3 : (ARCHETYPES[index % ARCHETYPES.length] ?? input.hook.archetypeNo);
    const copy = mockCopy(input.hook.hook, input.kit, index);
    if (input.direction === "bolder") {
      copy.body = "Say the outcome in fewer words, and make the claim harder to ignore.";
      copy.cta = "Start now";
    }
    if (status.copy === "anthropic" && index < 3) {
      const text = await anthropicText(
        "Write one B2B ad. JSON only: {\"headline\":\"\",\"body\":\"\",\"cta\":\"\"}. Headline is the hook. No hashtags.",
        `Hook: ${input.hook.hook}. Brand: ${input.kit?.name}. Brief: ${input.brief}. Direction: ${input.direction || "none"}. Variation ${index + 1}.`,
      ).catch(() => null);
      if (text) {
        try {
          const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { headline?: string; body?: string; cta?: string };
          if (parsed.headline) copy.headline = parsed.headline;
          if (parsed.body) copy.body = parsed.body;
          if (parsed.cta) copy.cta = parsed.cta;
        } catch { /* keep mock copy */ }
      }
    }
    const imagePrompt = `Abstract product photograph for ${input.kit?.name || "a B2B product"}, ${input.hook.archetype}, quiet lighting, no text`;
    const imageUrl = status.image === "higgsfield" && index === 0 ? await higgsfieldImage(imagePrompt).catch(() => null) : null;
    const score = Math.round((0.92 - (hash(`${copy.headline}${index}`) % 28) / 100) * 100) / 100;
    yield {
      id: `gen-${runId}-${index + 1}`,
      hook: input.hook.hook,
      archetypeNo,
      archetype: ARCHETYPE_FULL[archetypeNo] ?? input.hook.archetype,
      ...copy,
      score,
      critique: "Mock critic. Scores are deterministic stand-ins, highest first.",
      format: input.format,
      colors: palette(input.kit, index),
      imagePrompt,
      imageUrl,
      providers: {
        copy: status.copy,
        image: imageUrl ? "higgsfield" : "mock",
        critic: "mock",
      },
    };
  }
}

export async function buildVariants(input: {
  brief: string;
  hook: HookIdea;
  format: AdFormat;
  kit: BrandKit | null;
  count?: number;
}): Promise<GeneratedVariant[]> {
  const variants: GeneratedVariant[] = [];
  for await (const variant of eachVariant(input)) variants.push(variant);
  return variants.sort((a, b) => b.score - a.score);
}

/** A second copy pass. Does not call an image model and does not spend a generation run. */
export async function rewriteCopy(current: { headline: string; body: string; cta: string }, kit: BrandKit | null): Promise<{ headline: string; body: string; cta: string; provider: string }> {
  const text = await anthropicText(
    "Rewrite this B2B ad. JSON only: {\"headline\":\"\",\"body\":\"\",\"cta\":\"\"}. Keep the same offer. No hashtags.",
    `Headline: ${current.headline}. Body: ${current.body}. CTA: ${current.cta}. Brand: ${kit?.name ?? ""}`,
  ).catch(() => null);
  if (text) {
    try {
      const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { headline?: string; body?: string; cta?: string };
      if (parsed.headline && parsed.body && parsed.cta) return { headline: parsed.headline, body: parsed.body, cta: parsed.cta, provider: "anthropic" };
    } catch { /* mock below */ }
  }
  return {
    headline: `Now: ${current.headline.replace(/^Now: /, "").replace(/\.$/, "")}`,
    body: "A second pass on the same visual. The layout stays in the template.",
    cta: current.cta === "See it live" ? "Book a walkthrough" : "See it live",
    provider: "mock",
  };
}

export async function clarify(brief: string, kit: BrandKit | null): Promise<{ question: string; provider: string }> {
  const text = await anthropicText(
    "Ask one short clarifying question before writing ads. One sentence. No preamble.",
    `Brand: ${kit?.name ?? "unknown"}. Brief: ${brief}`,
  ).catch(() => null);
  if (text?.trim()) return { question: text.trim().slice(0, 280), provider: "anthropic" };
  return { question: "Who is this for, and what should they do next?", provider: "mock" };
}
