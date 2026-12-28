import type Anthropic from "@anthropic-ai/sdk";
import { storedPicture } from "@/lib/blueprint/picture";
import { askFor, BLUEPRINT_RULES, BLUEPRINT_SCHEMA, conceptText, layoutText, readBlueprint, type Blueprint } from "@/lib/blueprint/shape";
import { addBatch, closeBatch, forgetBlueprints, saveBlueprints, type BatchRow, type BlueprintRow } from "@/lib/blueprint/store";
import { claude, claudeAnswer, claudeCost, claudeModels, claudeParams, imageBlock } from "@/lib/claude";
import { embed, EMBEDDING_MODEL } from "@/lib/embed";
import { askJudge } from "@/lib/generate/judge";
import { familyOf } from "@/lib/render/families";
import type { Ad } from "@/lib/types";

/** Reading ads in a batch: sent now, collected when the model is done, usually within the hour. A batch costs half. */

/** Pictures travel inside the request, so one batch stays small enough to be built within a minute. */
export const BATCH_SIZE = 40;

const leakSource = (ad: Ad) => ({ company: ad.company, texts: [ad.hook, ad.ocrText, ad.introText] });

async function inTurns<T, R>(items: T[], width: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      out[index] = await work(items[index]);
    }
  }));
  return out;
}

export async function buildRequests(ads: Ad[], model: string): Promise<{ requests: Anthropic.Messages.BatchCreateParams.Request[]; missing: Ad[] }> {
  const requests: Anthropic.Messages.BatchCreateParams.Request[] = [];
  const missing: Ad[] = [];
  const pictures = await inTurns(ads, 6, storedPicture);
  ads.forEach((ad, index) => {
    const picture = pictures[index];
    if (!picture) return missing.push(ad);
    requests.push({ custom_id: ad.id, params: claudeParams({ model, system: BLUEPRINT_RULES, schema: BLUEPRINT_SCHEMA, effort: "low", maxTokens: 8000, content: [imageBlock(picture.bytes), { type: "text", text: askFor(picture) }] }) });
  });
  return { requests, missing };
}

/** Sends up to BATCH_SIZE ads. Returns the batch's id. */
export async function sendBatch(ads: Ad[], pass: "first" | "second", by: string | null): Promise<{ id: string | null; sent: number; missing: number }> {
  const model = pass === "first" ? claudeModels().reader : claudeModels().secondReader;
  const { requests, missing } = await buildRequests(ads.slice(0, BATCH_SIZE), model);
  if (missing.length && pass === "first") await saveBlueprints(missing.map((ad) => ({ ad_id: ad.id, status: "failed", model, error: "The picture could not be read", attempts: 2 })));
  if (!requests.length) return { id: null, sent: 0, missing: missing.length };
  const batch = await claude().messages.batches.create({ requests });
  await addBatch({ id: batch.id, pass, model, ad_ids: requests.map((request) => request.custom_id), created_by: by });
  return { id: batch.id, sent: requests.length, missing: missing.length };
}

/** What a reading becomes in the table. */
export function blueprintColumns(ad: Ad, blueprint: Blueprint): Record<string, unknown> {
  // The type a person gave an ad stands; the model's reading fills in the rest.
  const archetypeNo = ad.reviewStatus === "curated" && ad.archetypeNo ? ad.archetypeNo : blueprint.archetypeNo;
  return {
    blueprint,
    archetype_no: archetypeNo,
    layout_code: blueprint.layoutCode,
    render_family: familyOf({ archetypeNo, layout: ad.layout, visualTags: ad.visualTags, blueprint: { ...blueprint, archetypeNo } }),
    aspect: blueprint.canvas.aspect,
    requires: blueprint.requires,
    craft_score: blueprint.craftScore,
    reusability: blueprint.reusability,
    defects: blueprint.defects,
  };
}

type Read = { ad: Ad; blueprint: Blueprint; model?: string };
type Unread = { ad: Ad; error: string };

/** A first reading into the table: the blueprint, its two vectors for finding it again, and the ads that could not be read. */
async function saveReadings(read: Read[], failed: Unread[], model: string, known: Map<string, BlueprintRow>): Promise<{ vectors: boolean }> {
  const texts = read.flatMap(({ ad, blueprint }) => [layoutText(blueprint), conceptText(blueprint, { industry: ad.industryCode, personas: ad.personaTags, goal: ad.offerType })]);
  const vectors = await embed(texts).catch(() => null);
  const at = new Date().toISOString();
  await saveBlueprints(read.map(({ ad, blueprint, model: by }, index) => ({
    ad_id: ad.id,
    status: "extracted",
    model: by ?? model,
    ...blueprintColumns(ad, blueprint),
    layout_embedding: vectors ? JSON.stringify(vectors[index * 2]) : null,
    concept_embedding: vectors ? JSON.stringify(vectors[index * 2 + 1]) : null,
    embedding_model: vectors ? EMBEDDING_MODEL : null,
    error: null,
    attempts: (known.get(ad.id)?.attempts ?? 0) + 1,
    extracted_at: at,
  })));
  await saveBlueprints(failed.map(({ ad, error }) => ({ ad_id: ad.id, status: "failed", model, error, attempts: (known.get(ad.id)?.attempts ?? 0) + 1, extracted_at: at })));
  return { vectors: Boolean(vectors) || !read.length };
}

/** As many ads as one call reads at once without a batch. */
export const NOW_SIZE = 12;

/**
 * Reads a few ads at once, without a batch: at full price and within the minute. It is how a sample is read when Claude
 * cannot be reached (the judge that stands in reads them), and how a reading is tried before a whole batch is paid for.
 */
export async function readNow(ads: Ad[], known: Map<string, BlueprintRow>): Promise<{ ok: number; failed: number; usd: number; by: string | null; vectors: boolean; problems: string[] }> {
  const read: Read[] = [];
  const failed: Unread[] = [];
  let usd = 0;
  let by: string | null = null;
  await inTurns(ads.slice(0, NOW_SIZE), 4, async (ad) => {
    const picture = await storedPicture(ad);
    if (!picture) return void failed.push({ ad, error: "The picture could not be read" });
    const answer = await askJudge({ role: "reader", system: BLUEPRINT_RULES, text: askFor(picture), images: [picture.bytes], schema: BLUEPRINT_SCHEMA, effort: "low", maxTokens: 10_000 }, { timeoutMs: 80_000 }).catch((error) => ({ value: null, problem: error instanceof Error ? error.message.slice(0, 200) : "No answer", usd: 0, by: "" }));
    usd += answer?.usd ?? 0;
    by = answer?.by || by;
    const reading = answer?.value ? readBlueprint(answer.value, picture, leakSource(ad)) : { blueprint: null, problem: answer?.problem ?? "No answer" };
    if (reading.blueprint) read.push({ ad, blueprint: reading.blueprint, model: answer?.by || undefined });
    else failed.push({ ad, error: reading.problem ?? "Unreadable" });
  });
  const { vectors } = await saveReadings(read, failed, by ?? "none", known);
  return { ok: read.length, failed: failed.length, usd, by, vectors, problems: failed.map((item) => `${item.ad.id}: ${item.error}`) };
}

/**
 * One ad that a run is waiting for: the person picked this very ad to build on, and nobody has read how it is built.
 * Read within `waitMs` and kept, so the next run has it for free. Null when it cannot be read in that time; a reading
 * that failed is not written down, so the next run tries again.
 */
export async function readOne(ad: Ad, known: Map<string, BlueprintRow>, waitMs: number): Promise<Blueprint | null> {
  const picture = await storedPicture(ad).catch(() => null);
  if (!picture) return null;
  const answer = await askJudge({ role: "reader", system: BLUEPRINT_RULES, text: askFor(picture), images: [picture.bytes], schema: BLUEPRINT_SCHEMA, effort: "low", maxTokens: 10_000 }, { timeoutMs: waitMs }).catch(() => null);
  const reading = answer?.value ? readBlueprint(answer.value, picture, leakSource(ad)) : null;
  if (!reading?.blueprint) {
    console.warn(`[blueprint] ${ad.id} could not be read for the run that waits for it: ${reading?.problem ?? answer?.problem ?? "no answer in time"}`);
    return null;
  }
  const { blueprint } = reading;
  // Kept while the run goes on. The run does not wait for it.
  void saveReadings([{ ad, blueprint, model: answer?.by || undefined }], [], answer?.by ?? "none", known).then(forgetBlueprints).catch((error) => console.error("[blueprint] a reading could not be kept:", error));
  return blueprint;
}

/** Saves a finished batch. Null while the model is still reading. */
export async function collectBatch(row: BatchRow, ads: Ad[], known: Map<string, BlueprintRow>): Promise<{ ok: number; failed: number; usd: number } | null> {
  const batch = await claude().messages.batches.retrieve(row.id);
  if (batch.processing_status !== "ended") return null;
  const byId = new Map(ads.map((ad) => [ad.id, ad]));
  const read: { ad: Ad; blueprint: Blueprint }[] = [];
  const failed: { ad: Ad; error: string }[] = [];
  const tokens = { input: 0, output: 0 };
  const answers: { ad: Ad; value: unknown }[] = [];
  for await (const item of await claude().messages.batches.results(row.id)) {
    const ad = byId.get(item.custom_id);
    if (!ad) continue;
    if (item.result.type !== "succeeded") {
      failed.push({ ad, error: item.result.type === "errored" ? item.result.error.error.message.slice(0, 300) : `The batch ${item.result.type}` });
      continue;
    }
    const { usage } = item.result.message;
    tokens.input += usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
    tokens.output += usage.output_tokens;
    const answer = claudeAnswer(item.result.message);
    if (answer.problem) failed.push({ ad, error: answer.problem });
    else answers.push({ ad, value: answer.value });
  }
  await inTurns(answers, 6, async ({ ad, value }) => {
    const size = await storedPicture(ad);
    const reading = size ? readBlueprint(value, size, leakSource(ad)) : { blueprint: null, problem: "The picture could not be read" };
    if (reading.blueprint) read.push({ ad, blueprint: reading.blueprint });
    else failed.push({ ad, error: reading.problem ?? "Unreadable" });
  });

  if (row.pass === "second") {
    // The second reading sits beside the first and changes nothing about it.
    await saveBlueprints(read.flatMap(({ ad, blueprint }) => {
      const first = known.get(ad.id);
      return first ? [{ ad_id: ad.id, status: first.status, model: first.model, second_model: row.model, second_blueprint: blueprint }] : [];
    }));
  } else {
    await saveReadings(read, failed, row.model, known);
  }
  const usd = claudeCost(row.model, tokens, true);
  await closeBatch(row.id, { read_ok: read.length, read_failed: failed.length, input_tokens: tokens.input, output_tokens: tokens.output, cost_usd: usd.toFixed(4) });
  return { ok: read.length, failed: failed.length, usd };
}
