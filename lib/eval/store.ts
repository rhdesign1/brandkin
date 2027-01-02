import { supabaseConfigured } from "@/lib/auth";
import type { Arm, Rating } from "@/lib/eval/summary";
import type { BrandKit, GeneratedVariant } from "@/lib/generate/types";
import type { BrandProof } from "@/lib/proof/proofs";
import { supabaseRest } from "@/lib/supabase-rest";

export type EvalPicture = { formatId: string; key: string; width: number; height: number };

export type VersionRow = {
  id: string;
  user_id: string;
  label: string;
  commit: string | null;
  models: Record<string, string>;
  kit: BrandKit | Record<string, never>;
  proofs: BrandProof[];
  created_at: string;
};

export type EvalAdRow = {
  id: string;
  version_id: string;
  user_id: string;
  brief_id: string;
  slot: number;
  arm: Arm;
  held: boolean;
  pictures: EvalPicture[];
  refs: string[];
  variant: Partial<GeneratedVariant>;
  notes: string[];
  usd_made: number;
  usd_check: number;
  ms_made: number;
  ms_check: number;
  unpriced: string[];
  rating: Rating | null;
  comment: string | null;
  rated_at: string | null;
  created_at: string;
};

/** Everything the page needs of an ad; the ad itself stays behind. */
const LIGHT = "id,version_id,user_id,brief_id,slot,arm,held,pictures,refs,notes,usd_made,usd_check,ms_made,ms_check,unpriced,rating,comment,rated_at,created_at";
export type LightAd = Omit<EvalAdRow, "variant">;

/** A local copy of the app has no database: it keeps the evaluation until it stops. */
const memory = globalThis as { __adkinEval?: { versions: VersionRow[]; ads: EvalAdRow[] } };
const here = () => (memory.__adkinEval ??= { versions: [], ads: [] });
const mine = (userId: string) => `user_id=eq.${encodeURIComponent(userId)}`;

export async function listVersions(userId: string): Promise<VersionRow[]> {
  if (!supabaseConfigured()) return here().versions.filter((row) => row.user_id === userId);
  return (await supabaseRest<VersionRow[]>(`eval_versions?${mine(userId)}&select=*&order=created_at`)).data;
}

export async function listEvalAds(userId: string): Promise<LightAd[]> {
  if (!supabaseConfigured()) return here().ads.filter((row) => row.user_id === userId);
  const rows: LightAd[] = [];
  for (;;) {
    const { data } = await supabaseRest<LightAd[]>(`eval_ads?${mine(userId)}&select=${LIGHT}&order=created_at,id&limit=1000&offset=${rows.length}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export async function addVersion(row: VersionRow): Promise<void> {
  if (!supabaseConfigured()) here().versions.push(row);
  else await supabaseRest("eval_versions", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(row) });
}

/** A version put aside, or named anew. Its ads stay in the table; the page no longer asks for a rating of them. */
export async function tidyVersion(userId: string, id: string, change: { label?: string; aside?: boolean }): Promise<void> {
  const row = (await listVersions(userId)).find((item) => item.id === id);
  if (!row) return;
  const patch = { ...(change.label ? { label: change.label } : {}), ...(change.aside === undefined ? {} : { models: { ...row.models, aside: change.aside ? "1" : "" } }) };
  if (!supabaseConfigured()) Object.assign(row, patch);
  else await supabaseRest(`eval_versions?id=eq.${encodeURIComponent(id)}&${mine(userId)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch) });
}

/** A brief's ads in one version, taken away so that it can be made again. An ad that was already rated stays, and so does its brief. */
export async function dropBrief(userId: string, version: string, brief: string): Promise<void> {
  if (!supabaseConfigured()) {
    const all = here().ads;
    if (!all.some((row) => row.version_id === version && row.brief_id === brief && row.rating)) all.splice(0, all.length, ...all.filter((row) => !(row.version_id === version && row.brief_id === brief && row.user_id === userId)));
    return;
  }
  const { data: rated } = await supabaseRest<{ id: string }[]>(`eval_ads?version_id=eq.${encodeURIComponent(version)}&brief_id=eq.${encodeURIComponent(brief)}&${mine(userId)}&rating=not.is.null&select=id&limit=1`);
  if (rated?.length) return;
  await supabaseRest(`eval_ads?version_id=eq.${encodeURIComponent(version)}&brief_id=eq.${encodeURIComponent(brief)}&${mine(userId)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

/** The ads of one brief. When two windows made it at once, the first one counts. */
export async function addEvalAds(rows: EvalAdRow[]): Promise<void> {
  if (!supabaseConfigured()) here().ads.push(...rows);
  else await supabaseRest("eval_ads?on_conflict=version_id,brief_id,slot,arm", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(rows) });
}

export async function rateAd(userId: string, id: string, rating: Rating | null, comment: string | null): Promise<void> {
  const patch = { rating, comment, rated_at: rating ? new Date().toISOString() : null };
  if (!supabaseConfigured()) Object.assign(here().ads.find((row) => row.id === id && row.user_id === userId) ?? {}, patch);
  else await supabaseRest(`eval_ads?id=eq.${encodeURIComponent(id)}&${mine(userId)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch) });
}
