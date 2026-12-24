/**
 * Reads library ads into blueprints from the command line. The Blueprints page does the same with buttons.
 *
 *   npm run blueprints -- --limit 30 --dry-run     what would be sent and what it costs; calls no model
 *   npm run blueprints -- --limit 30               sends the first 30 and waits for them
 *   npm run blueprints -- --ids ab-0001,ab-0002    these ads
 *   npm run blueprints                             everything not read yet
 *
 * Needs ANTHROPIC_API_KEY, GEMINI_API_KEY (for the vectors) and the Supabase service role in the environment.
 */
import { BATCH_SIZE, buildRequests, collectBatch, sendBatch } from "@/lib/blueprint/batch";
import { readable, readingTokens, sampleAds, toRead } from "@/lib/blueprint/plan";
import { listBatches, listBlueprints, type BlueprintRow } from "@/lib/blueprint/store";
import { claudeCost, claudeModels, claudeReady } from "@/lib/claude";
import { loadAds } from "@/lib/store";

const flag = (name: string) => process.argv.includes(`--${name}`);
const option = (name: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? null : process.argv[at + 1] ?? null;
};
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const dry = flag("dry-run");
  const { ads, mode } = await loadAds();
  const known = await listBlueprints(true).catch((error) => {
    if (dry) return new Map<string, BlueprintRow>();
    throw error;
  });
  const running = (await listBatches().catch(() => [])).filter((batch) => batch.status === "running");
  const waiting = new Set(running.filter((batch) => batch.pass === "first").flatMap((batch) => batch.ad_ids));
  const ids = option("ids")?.split(",").map((id) => id.trim());
  const open = ids ? readable(ads).filter((ad) => ids.includes(ad.id)) : toRead(ads, known, waiting);
  const limit = Number(option("limit")) || open.length;
  const picked = limit < open.length ? sampleAds(open, limit) : open;
  const model = claudeModels().reader;
  console.log(`${picked.length} ads to read (library: ${mode}, ${readable(ads).length} readable, ${known.size} known, ${waiting.size} waiting)`);
  console.log(`Model ${model}, about $${claudeCost(model, readingTokens(picked.length), true).toFixed(2)}`);
  if (dry) {
    const { requests, missing } = await buildRequests(picked.slice(0, BATCH_SIZE), model);
    console.log(`First batch: ${requests.length} requests, ${(JSON.stringify(requests).length / 1e6).toFixed(1)} MB, ${missing.length} pictures missing`);
    return;
  }
  if (!claudeReady()) throw new Error("ANTHROPIC_API_KEY is not set.");
  for (let at = 0; at < picked.length; at += BATCH_SIZE) {
    const sent = await sendBatch(picked.slice(at, at + BATCH_SIZE), "first", "script");
    console.log(`Sent ${sent.sent}${sent.missing ? `, ${sent.missing} without a picture` : ""}`);
  }
  for (;;) {
    const open = (await listBatches()).filter((batch) => batch.status === "running");
    if (!open.length) break;
    for (const batch of open.reverse()) {
      const result = await collectBatch(batch, ads, await listBlueprints(true));
      if (result) console.log(`${batch.id}: ${result.ok} read, ${result.failed} failed, $${result.usd.toFixed(3)}`);
    }
    await pause(30_000);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
