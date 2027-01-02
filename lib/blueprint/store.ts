import { supabaseConfigured } from "@/lib/auth";
import type { Blueprint, Requirement } from "@/lib/blueprint/shape";
import { SCHEMA_VERSION } from "@/lib/blueprint/shape";
import { supabaseRest } from "@/lib/supabase-rest";

export type BlueprintStatus = "extracted" | "verified" | "wrong" | "rejected" | "failed";

export type BlueprintRow = {
  ad_id: string;
  schema_version: number;
  status: BlueprintStatus;
  model: string;
  blueprint: Blueprint | null;
  archetype_no: number | null;
  layout_code: string | null;
  render_family: string | null;
  aspect: string | null;
  requires: Requirement[];
  craft_score: number | null;
  reusability: number | null;
  defects: string[];
  error: string | null;
  attempts: number;
  second_model: string | null;
  second_blueprint: Blueprint | null;
  review_note: string | null;
  reviewed_at: string | null;
};

export type BatchRow = {
  id: string;
  pass: "first" | "second";
  model: string;
  ad_ids: string[];
  status: "running" | "collected";
  read_ok: number;
  read_failed: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  created_at: string;
};

const LIGHT = "ad_id,schema_version,status,model,archetype_no,layout_code,render_family,aspect,requires,craft_score,reusability,defects,error,attempts,second_model,review_note,reviewed_at";

/** Every page of a table; PostgREST answers with at most a thousand rows at a time. */
async function pages<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data } = await supabaseRest<T[]>(`${path}&limit=1000&offset=${rows.length}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

/** The blueprints as far as they are read. An empty map while the table is missing, so everything built on it falls back to the tags. */
export async function listBlueprints(full = false): Promise<Map<string, BlueprintRow>> {
  if (!supabaseConfigured()) return new Map();
  const rows = await pages<BlueprintRow>(`ad_blueprints?select=${LIGHT}${full ? ",blueprint,second_blueprint" : ""}&schema_version=eq.${SCHEMA_VERSION}&order=ad_id`);
  return new Map(rows.map((row) => [row.ad_id, row]));
}

const memory = globalThis as { __adkinBlueprints?: { at: number; rows: Promise<Map<string, BlueprintRow>> } };

/** The same for a run: kept for a few minutes, and never the reason a run fails. */
export function knownBlueprints(): Promise<Map<string, BlueprintRow>> {
  const kept = memory.__adkinBlueprints;
  if (kept && Date.now() - kept.at < 5 * 60_000) return kept.rows;
  const rows = listBlueprints(true).catch(() => new Map<string, BlueprintRow>());
  memory.__adkinBlueprints = { at: Date.now(), rows };
  return rows;
}

export function forgetBlueprints(): void {
  memory.__adkinBlueprints = undefined;
}

export async function saveBlueprints(rows: Record<string, unknown>[]): Promise<void> {
  if (!rows.length) return;
  await supabaseRest("ad_blueprints?on_conflict=ad_id,schema_version", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows.map((row) => ({ schema_version: SCHEMA_VERSION, ...row }))),
  });
  forgetBlueprints();
}

export async function patchBlueprint(adId: string, change: Record<string, unknown>): Promise<void> {
  await supabaseRest(`ad_blueprints?ad_id=eq.${encodeURIComponent(adId)}&schema_version=eq.${SCHEMA_VERSION}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(change) });
  forgetBlueprints();
}

export async function listBatches(): Promise<BatchRow[]> {
  if (!supabaseConfigured()) return [];
  const { data } = await supabaseRest<BatchRow[]>("ad_blueprint_batches?select=*&order=created_at.desc&limit=200");
  return data.map((row) => ({ ...row, cost_usd: Number(row.cost_usd) }));
}

export async function addBatch(row: { id: string; pass: string; model: string; ad_ids: string[]; created_by: string | null }): Promise<void> {
  await supabaseRest("ad_blueprint_batches", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(row) });
}

export async function closeBatch(id: string, change: Record<string, unknown>): Promise<void> {
  await supabaseRest(`ad_blueprint_batches?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ...change, status: "collected", collected_at: new Date().toISOString() }) });
}
