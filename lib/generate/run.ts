import { adIcons } from "@/lib/generate/ad-icons";
import { phaseLabel, type BuildPhase } from "@/lib/generate/build";
import { picturePrompt, pictureRatio } from "@/lib/generate/picture";
import { composeDeltas, composeText, generateSupportingImage, providerStatus } from "@/lib/generate/providers";
import { referenceBrief, type ReferenceAd } from "@/lib/generate/references";
import { structureBrief, type Tightness } from "@/lib/generate/structure";
import { layoutCopyRule, layoutFor, layoutHasImage, setRule, withoutHeadline, type AdLayout } from "@/lib/generate/layouts";
import { palette } from "@/lib/generate/templates";
import { quoteByline, type AdColors, type AdFormat, type BrandKit, type GeneratedVariant, type HookIdea, type KitQuote, type VariantReference } from "@/lib/generate/types";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

const ARCHETYPES = [1, 4, 3, 10, 7];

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
  const composed = await composeText(
    "You write B2B ad hooks. Return JSON only: {\"ideas\":[{\"hook\":\"\",\"archetypeNo\":1}]}. archetypeNo is 1, 3, 4, 7, or 10. No markdown.",
    `Brand: ${kit?.name ?? "unknown"}. Voice: ${kit?.voice ?? ""}. Brief: ${brief}`,
    { json: true, task: "copy", thinking: "LOW" },
  ).catch(() => null);
  const text = composed?.text ?? null;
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
    return { ideas: ideas.length ? ideas : fallback, provider: composed?.provider ?? "mock" };
  } catch {
    return { ideas: fallback, provider: "mock" };
  }
}

/** Short brand facts for every copy prompt: what the model may claim, and for whom. */
function brandFacts(kit: BrandKit | null): string {
  if (!kit) return "Brand: the brand.";
  const parts = [`Brand: ${kit.name}.`];
  if (kit.category) parts.push(`Category: ${kit.category}.`);
  if (kit.audience) parts.push(`Audience: ${kit.audience}.`);
  if (kit.voice) parts.push(`Voice: ${kit.voice.slice(0, 240)}.`);
  const business = kit.business;
  if (business?.summary) parts.push(`What it is: ${business.summary.slice(0, 240)}`);
  if (business?.products.length) parts.push(`Products: ${business.products.slice(0, 5).map((item) => `${item.name}${item.detail ? ` (${item.detail.slice(0, 80)})` : ""}`).join("; ")}.`);
  if (business?.buyers.length) parts.push(`Buyers: ${business.buyers.slice(0, 3).map((item) => item.name).join("; ")}.`);
  if (business?.problem) parts.push(`Problem it solves: ${business.problem.slice(0, 200)}`);
  if (business?.positioning) parts.push(`Positioning: ${business.positioning.slice(0, 200)}`);
  if (business?.edge) parts.push(`Edge: ${business.edge.slice(0, 200)}`);
  if (business?.goals.length) parts.push(`The ad should drive: ${business.goals.join(", ")}.`);
  if (business?.customers.length) parts.push(`Customers the brand names publicly: ${business.customers.slice(0, 8).join(", ")}.`);
  const facts = [...kit.claims, ...kit.proof].filter(Boolean).slice(0, 6).join("; ");
  if (facts) parts.push(`Claims and proof the brand makes, the only numbers you may use: ${facts.slice(0, 500)}.`);
  const manual = business?.manual;
  if (manual?.voice) parts.push(`Tone rules from the brand manual: ${manual.voice.slice(0, 240)}`);
  if (manual?.donts.length) parts.push(`The brand manual forbids: ${manual.donts.slice(0, 5).join("; ").slice(0, 400)}.`);
  if (business?.notes) parts.push(`Rules and facts the brand gave in its own words (follow them; legal lines are verbatim): ${business.notes.slice(0, 1200)}`);
  return parts.join(" ");
}

export function referenceOf(ad: { id: string; company: string; storageKey: string | null; href?: string; why?: string }): VariantReference {
  return {
    id: ad.id,
    company: ad.company,
    thumb: ad.storageKey ? `/api/media/preview/${encodeURIComponent(ad.storageKey)}?w=480` : "",
    ...(ad.href ? { href: ad.href } : {}),
    ...(ad.why ? { why: ad.why } : {}),
  };
}

export type BuildEvent = {
  index: number;
  phase: BuildPhase;
  status: string;
  layout?: AdLayout;
  headline?: string;
  body?: string;
  cta?: string;
  colors?: AdColors;
  logoUrl?: string | null;
  imageUrl?: string | null;
  imagePending?: boolean;
  width?: number;
  height?: number;
  variant?: GeneratedVariant;
};

/** The customer quote a quote card prints: the shorter ones first, since they read at a glance; each card of a run takes the next. */
export function pickQuote(kit: BrandKit | null, index: number): KitQuote | null {
  const quotes = [...(kit?.quotes ?? [])].sort((a, b) => a.text.length - b.text.length);
  if (!quotes.length) return null;
  const short = quotes.filter((item) => item.text.length <= 220);
  const pool = short.length ? short : quotes.slice(0, 1);
  return pool[index % pool.length];
}

/** Copy when no copy model answers: lines the brand itself wrote, never the person's prompt. */
function kitCopy(kit: BrandKit | null, index: number): { headline: string; body: string; cta: string } {
  const name = kit?.name || "The product";
  const business = kit?.business;
  const firstSentence = (text: string | null | undefined) => (text ?? "").split(/(?<=[.!?])\s/)[0]?.trim() ?? "";
  const lines = [...(kit?.claims ?? []), business?.edge, business?.positioning, firstSentence(business?.summary)]
    .map((line) => (line ?? "").replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 8 && line.length <= 80);
  return {
    headline: lines[index % Math.max(1, lines.length)] || name,
    body: firstSentence(business?.summary) || kit?.voice?.slice(0, 140) || "",
    cta: index % 2 === 0 ? "See the product" : "Book a walkthrough",
  };
}

/** The stream route may run 60 s; images get what is left of 50 s from the start of the run. */
const IMAGE_BUDGET_MS = 50_000;
/** A picture is drawn from the headline. When that takes longer than this, it starts from the brand alone, to be there in time. */
const HEADLINE_WAIT_MS = 12_000;

function beat(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Yields from several streams as each produces, so one slow card never holds back the others. */
export async function* mergeStreams<T>(streams: AsyncGenerator<T>[]): AsyncGenerator<T> {
  const pull = (index: number) => streams[index].next().then((result) => ({ index, result }));
  const pending = new Map(streams.map((_, index) => [index, pull(index)]));
  while (pending.size) {
    const { index, result } = await Promise.race(pending.values());
    if (result.done) {
      pending.delete(index);
      continue;
    }
    pending.set(index, pull(index));
    yield result.value;
  }
}

async function* headlineStream(input: {
  user: string;
  fallback: string;
  rule: string;
  onModel?: (provider: string) => void;
}): AsyncGenerator<string> {
  let streamed = false;
  if (providerStatus().copy !== "mock") {
    for await (const text of composeDeltas(
      `Write one B2B ad headline. Output only the headline, one line, no quotes. Do not copy another brand's name, wording, or imagery. Never repeat the person's request as the headline. ${input.rule}`,
      input.user,
      { thinking: "LOW", onProvider: input.onModel },
    )) {
      const line = text.split("\n")[0]?.replace(/^["']|["']$/g, "").trim();
      if (!line) continue;
      streamed = true;
      yield line;
    }
  }
  if (streamed) return;
  const words = input.fallback.split(/\s+/).filter(Boolean);
  let line = "";
  for (const word of words) {
    line = line ? `${line} ${word}` : word;
    yield line;
    await beat(42);
  }
}

/** What "bolder" and the like ask of the copy. */
const DIRECTIONS: Record<string, string> = {
  bolder: "bolder than before: shorter, sharper, one claim, no softeners and no new facts",
  stat: "led by a number from the brand's own proof",
};

export type RunPlan = {
  brief: string;
  kit: BrandKit | null;
  /** Every size each ad is made in. One ad is written and pictured once, then drawn in all of them. */
  formats: AdFormat[];
  count?: number;
  runId?: string;
  /** The ads to build on. With one, all four ads keep its layout and differ in what they say; with more, each new ad follows one of them. */
  references: ReferenceAd[];
  /** How close to stay to a single reference. */
  tightness?: Tightness;
  /** The ad type the person chose, when they chose one. */
  archetypeNo?: number | null;
  /** A follow-up keeps the layouts of the ads it changes: one per ad, or one for all. */
  layouts?: AdLayout[];
  /** A follow-up keeps the messages of the ads it changes, given by their headlines: one per ad, or one for all. */
  messages?: string[];
  direction?: string | null;
};

export type AdPlan = { reference: ReferenceAd | null; archetypeNo: number; layout: AdLayout };

const nth = <T,>(items: T[] | undefined, index: number): T | null => (items?.length ? items[index % items.length] : null);

/** Which ad each new one follows, and so its type and its layout. Nothing here changes a layout to make a set look varied. */
export function planAds(input: Pick<RunPlan, "references" | "archetypeNo" | "layouts" | "kit" | "count">): AdPlan[] {
  const count = Math.min(8, Math.max(1, input.count ?? 4));
  const quote = Boolean(input.kit?.quotes?.length);
  return Array.from({ length: count }, (_, index) => {
    const reference = input.references.length ? input.references[index % input.references.length] : null;
    const archetypeNo = reference?.archetypeNo ?? input.archetypeNo ?? 1;
    const layout = nth(input.layouts, index) ?? layoutFor(archetypeNo, reference?.layout, { number: reference?.usesNumber, quote });
    return { reference, archetypeNo, layout };
  });
}

/** What the copy model reads about one ad. Of the reference ad it holds structure only. */
export function adPrompt(input: RunPlan, plan: AdPlan, index: number, count: number): string {
  const { reference } = plan;
  const alone = input.references.length === 1;
  const message = nth(input.messages, index);
  return [
    reference
      ? alone
        ? structureBrief({ adId: reference.id, archetypeNo: reference.archetypeNo, layout: reference.layout, hookType: reference.hookType, visualDescription: reference.visualDescription, tightness: input.tightness ?? "match" })
        : referenceBrief(reference)
      : `Ad type: ${ARCHETYPE_FULL[plan.archetypeNo] ?? "Outcome scene"}.`,
    input.brief ? `Brief: ${input.brief.replace(/[.\s]+$/, "")}.` : "",
    message ? `Keep the message of this headline, which is the brand's own, and say it in new words: "${message}".` : "",
    brandFacts(input.kit),
    `Variation ${index + 1} of ${count}.`,
    input.direction ? `Direction: ${DIRECTIONS[input.direction] ?? input.direction}.` : "",
  ].filter(Boolean).join(" ");
}

/** Construction steps for the canvas. Each yield is one visible change. */
export async function* streamBuild(input: RunPlan & {
  /** Puts a picture where it stays and gives its address. Without it, the picture travels inside the ad. */
  keepImage?: (url: string) => Promise<string>;
}): AsyncGenerator<BuildEvent> {
  const [format] = input.formats;
  const status = providerStatus();
  const runId = input.runId || Date.now().toString(36);
  const started = Date.now();
  const plans = planAds(input);
  const count = plans.length;
  const layouts = plans.map((plan) => plan.layout);
  // Every card gets its own picture, drawn from what the card says. Pictures are slow, so each starts as soon as its headline is
  // written and runs while the body is; a card waits for its own only at the visual phase, and never past the function's time budget.
  const noImage = { url: null, provider: "mock" as const, prompt: "" };
  const images: (Promise<{ url: string | null; provider: string; prompt: string }> | undefined)[] = [];
  const startImage = (index: number, headline: string | null) => {
    const { layout } = plans[index];
    if (images[index] || status.image === "mock" || !layoutHasImage(layout)) return;
    images[index] = picturePrompt(headline, layout, input.kit)
      .then(async (prompt) => {
        const made = await generateSupportingImage(prompt, pictureRatio(layout, input.formats));
        return { ...made, url: made.url && input.keepImage ? await input.keepImage(made.url) : made.url, prompt };
      })
      .catch((error) => { console.error("[build] picture failed:", error); return noImage; });
  };
  const imageFor = (index: number) => Promise.race([
    images[index] ?? noImage,
    beat(Math.max(0, IMAGE_BUDGET_MS - (Date.now() - started))).then(() => noImage),
  ]);
  for (let index = 0; index < count; index += 1) {
    yield { index, phase: "frame", status: phaseLabel("frame"), layout: plans[index].layout, width: format.width, height: format.height };
    await beat(110);
  }
  // The variants build side by side: one after another, four cards outlast the route's 60 seconds.
  const one = async function* (index: number): AsyncGenerator<BuildEvent> {
    await beat(index * 160);
    const { reference, archetypeNo, layout } = plans[index];
    const copy = kitCopy(input.kit, index);
    const message = nth(input.messages, index);
    // Each ad with a message of its own already differs from the rest.
    const part = !message ? setRule(layouts, index) : input.messages?.length === 1 ? `This is one of ${count} takes on the same message. Open it differently than the others would.` : "";
    const rule = `${layoutCopyRule(layout)} ${part}`.trim();
    // Who wrote the card: the model that answered, or nobody.
    let writer: string | null = null;
    const colors = palette(input.kit, index, layout);
    yield { index, phase: "ground", status: phaseLabel("ground"), colors };
    await beat(240);
    yield { index, phase: "blocks", status: phaseLabel("blocks") };
    await beat(220);
    let headline = copy.headline;
    const late = setTimeout(() => {
      if (!adIcons("", layout, input.kit).length) startImage(index, null);
    }, HEADLINE_WAIT_MS);
    // A quote card prints a real customer's words from the brand's site, as written, and names who said them.
    const quote = layout === "quote" ? pickQuote(input.kit, index) : null;
    const quoteBy = quote ? quoteByline(quote) : undefined;
    const userPrompt = adPrompt(input, plans[index], index, count);
    if (quote) {
      headline = quote.text;
      yield { index, phase: "headline", status: phaseLabel("headline"), headline };
    } else try {
      for await (const line of headlineStream({ user: userPrompt, fallback: copy.headline, rule, onModel: (provider) => { writer = provider; } })) {
        headline = line;
        yield { index, phase: "headline", status: phaseLabel("headline"), headline };
      }
    } catch (error) {
      console.error("[build] headline stream failed:", error);
      if (!writer) headline = copy.headline;
      yield { index, phase: "headline", status: phaseLabel("headline"), headline };
    }
    clearTimeout(late);
    // An ad about named channels or tools shows those. Any other gets a picture of what its headline says.
    const icons = adIcons(headline, layout, input.kit);
    if (!icons.length) startImage(index, headline);
    if (status.copy !== "mock") {
      const composed = await composeText(
        `Write the body and CTA for this B2B ad. JSON only: {"body":"","cta":""}. No hashtags. Do not copy another brand's name, wording, or imagery. CTA at most 3 words. The body adds to the headline and never says it again. ${quote ? `The headline is a quote from ${quoteBy}, a customer, printed as said. The body is one short sentence in the brand's voice on what the brand does; do not repeat the quote.` : rule}`,
        `Headline: ${headline}. ${userPrompt}`,
        { json: true, task: "copy", thinking: "LOW", timeoutMs: Math.max(8_000, IMAGE_BUDGET_MS - (Date.now() - started)) },
      ).catch(() => null);
      const text = composed?.text ?? null;
      if (text) {
        try {
          const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { body?: string; cta?: string };
          if (parsed.body) copy.body = withoutHeadline(parsed.body, headline);
          if (parsed.cta) copy.cta = parsed.cta;
          // The headline is the ad's voice: whoever wrote it is the ad's writer. A quote's writer is the one of its body.
          if (parsed.body || parsed.cta) writer ??= composed?.provider ?? null;
        } catch { /* keep the template copy */ }
      }
    }
    yield { index, phase: "copy", status: phaseLabel("copy"), body: copy.body, cta: copy.cta };
    await beat(200);
    yield { index, phase: "logo", status: phaseLabel("logo"), logoUrl: input.kit?.logo.primary ?? input.kit?.logo.icon ?? null };
    await beat(180);
    const imagePending = !icons.length && Boolean(images[index]);
    yield { index, phase: "visual", status: phaseLabel("visual"), imagePending, imageUrl: null };
    const image = icons.length ? noImage : await imageFor(index);
    if (!imagePending) await beat(280);
    yield { index, phase: "visual", status: phaseLabel("visual"), imagePending: false, imageUrl: image.url };
    await beat(160);
    yield { index, phase: "review", status: phaseLabel("review") };
    await beat(320);
    const variant: GeneratedVariant = {
      id: `gen-${runId}-${index + 1}`,
      hook: reference?.hookType ?? message ?? "",
      archetypeNo,
      archetype: ARCHETYPE_FULL[archetypeNo] ?? "Outcome scene",
      headline,
      body: copy.body,
      cta: copy.cta,
      format,
      ...(input.formats.length > 1 ? { formats: input.formats } : {}),
      colors,
      imagePrompt: image.prompt,
      imageUrl: image.url,
      layout,
      ...(icons.length ? { icons } : {}),
      ...(quoteBy ? { quoteBy } : {}),
      providers: { copy: writer ?? "mock", image: icons.length ? "icons" : image.url ? image.provider : "mock" },
      basedOn: reference?.company ? referenceOf(reference) : null,
    };
    yield { index, phase: "done", status: phaseLabel("done"), variant };
  };
  yield* mergeStreams(plans.map((_, index) => one(index)));
}

/** A second copy pass. Does not call an image model and does not spend a generation run. */
export async function rewriteCopy(current: { headline: string; body: string; cta: string }, kit: BrandKit | null): Promise<{ headline: string; body: string; cta: string; provider: string }> {
  const composed = await composeText(
    "Rewrite this B2B ad in the brand's voice. JSON only: {\"headline\":\"\",\"body\":\"\",\"cta\":\"\"}. Keep the same offer and about the same length. Use no fact or number that is not given here. No hashtags.",
    `Headline: ${current.headline}. Body: ${current.body}. CTA: ${current.cta}. ${brandFacts(kit)}`,
    { json: true, task: "copy", thinking: "LOW" },
  ).catch(() => null);
  const text = composed?.text ?? null;
  if (text) {
    try {
      const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { headline?: string; body?: string; cta?: string };
      if (parsed.headline && parsed.body && parsed.cta) return { headline: parsed.headline, body: parsed.body, cta: parsed.cta, provider: composed?.provider ?? "mock" };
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
  const composed = await composeText(
    "Ask one short clarifying question before writing ads. One sentence. No preamble.",
    `Brand: ${kit?.name ?? "unknown"}. Brief: ${brief}`,
    { task: "copy", thinking: "LOW" },
  ).catch(() => null);
  if (composed?.text?.trim()) return { question: composed.text.trim().slice(0, 280), provider: composed.provider };
  return { question: "Who is this for, and what should they do next?", provider: "mock" };
}
