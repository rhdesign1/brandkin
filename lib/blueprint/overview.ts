import { disagreements, type Blueprint, type Requirement } from "@/lib/blueprint/shape";
import { readable, readingTokens, sampleAds, toRead } from "@/lib/blueprint/plan";
import { listBatches, listBlueprints, type BlueprintRow, type BlueprintStatus } from "@/lib/blueprint/store";
import { claudeCost, claudeModels, claudeReady } from "@/lib/claude";
import { unreadAds } from "@/lib/radar/read-new";
import { listWatched, radarStorage } from "@/lib/radar/store";
import { FAMILIES, FAMILY_IDS, familyOf, isFamily } from "@/lib/render/families";
import { loadAds } from "@/lib/store";
import type { Ad } from "@/lib/types";

/** Everything the review page shows, worked out on the server. */

export const PILOT = 30;
export const SPOT_CHECK = 100;

export type ReviewItem = {
  id: string;
  company: string;
  curated: boolean;
  status: BlueprintStatus;
  blueprint: Blueprint | null;
  family: string | null;
  requires: Requirement[];
  craft: number | null;
  reusability: number | null;
  defects: string[];
  error: string | null;
  note: string | null;
  /** Where a second model read it differently. Null when it has not been read twice. */
  second: string[] | null;
};

export type BlueprintOverview = {
  /** False while the tables or the model key are missing. */
  ready: { table: boolean; key: boolean };
  total: number;
  read: number;
  failed: number;
  left: number;
  running: number;
  /** Ads of the competitors this admin watches that nobody has read yet, and what reading them costs. */
  radar: { left: number; usd: number };
  spent: number;
  cost: { pilot: number; rest: number; second: number };
  models: { first: string; second: string };
  sample: ReviewItem[];
  /** Ads of the sample not read a second time yet. */
  secondLeft: number;
  families: { id: string; label: string; about: string; count: number; examples: string[] }[];
};

export function reviewItem(ad: Ad, row: BlueprintRow): ReviewItem {
  return {
    id: ad.id,
    company: ad.company,
    curated: ad.reviewStatus === "curated",
    status: row.status,
    blueprint: row.blueprint,
    family: isFamily(row.render_family) ? FAMILIES[row.render_family].label : null,
    requires: row.requires,
    craft: row.craft_score,
    reusability: row.reusability,
    defects: row.defects,
    error: row.error,
    note: row.review_note,
    second: row.blueprint && row.second_blueprint ? disagreements(row.blueprint, row.second_blueprint) : null,
  };
}

/** Families by how many library ads they cover, each with its best examples. Works from the tags until the ads are read. */
export function familyList(ads: Ad[], rows: Map<string, BlueprintRow>): BlueprintOverview["families"] {
  const groups = new Map(FAMILY_IDS.map((id) => [id, [] as { id: string; score: number }[]]));
  for (const ad of ads) {
    const row = rows.get(ad.id);
    if (row?.status === "rejected") continue;
    const id = row && isFamily(row.render_family) ? row.render_family : familyOf(ad);
    groups.get(id)!.push({ id: ad.id, score: (row?.craft_score ?? 0) * 2 + (ad.reviewStatus === "curated" ? 5 : 0) + (ad.qualityScore ?? 0) });
  }
  return [...groups]
    .map(([id, items]) => ({ id, label: FAMILIES[id].label, about: FAMILIES[id].about, count: items.length, examples: items.sort((a, b) => b.score - a.score).slice(0, 4).map((item) => item.id) }))
    .sort((a, b) => b.count - a.count);
}

/** `userId` is the admin, for the competitors they watch. */
export async function blueprintOverview(userId: string): Promise<BlueprintOverview> {
  const [{ ads }, unread] = await Promise.all([loadAds(), radarStorage() ? listWatched(userId).then(unreadAds).then((list) => list.length).catch(() => 0) : 0]);
  const all = readable(ads);
  let table = true;
  const [rows, batches] = await Promise.all([listBlueprints(true), listBatches()]).catch(() => {
    table = false;
    return [new Map<string, BlueprintRow>(), []] as const;
  });
  const running = batches.filter((batch) => batch.status === "running");
  const waiting = new Set(running.filter((batch) => batch.pass === "first").flatMap((batch) => batch.ad_ids));
  const left = toRead(all, rows, waiting).length;
  const done = all.filter((ad) => rows.get(ad.id)?.blueprint);
  const sample = sampleAds(done, SPOT_CHECK);
  const waitingSecond = new Set(running.filter((batch) => batch.pass === "second").flatMap((batch) => batch.ad_ids));
  const secondLeft = sample.filter((ad) => !rows.get(ad.id)?.second_blueprint && !waitingSecond.has(ad.id)).length;
  const models = claudeModels();
  const price = (model: string, count: number) => claudeCost(model, readingTokens(count), true);
  return {
    ready: { table, key: claudeReady() },
    total: all.length,
    read: done.length,
    failed: all.filter((ad) => rows.get(ad.id)?.status === "failed").length,
    left,
    running: running.length,
    radar: { left: unread, usd: claudeCost(models.radarReader, readingTokens(unread)) },
    spent: batches.reduce((sum, batch) => sum + batch.cost_usd, 0),
    cost: { pilot: price(models.reader, Math.min(PILOT, left)), rest: price(models.reader, left), second: price(models.secondReader, secondLeft) },
    models: { first: models.reader, second: models.secondReader },
    sample: sample.map((ad) => reviewItem(ad, rows.get(ad.id)!)),
    secondLeft,
    families: familyList(all, rows),
  };
}
