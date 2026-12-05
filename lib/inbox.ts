import { companyKey, type AdvertiserReview } from "@/lib/advertisers";
import { adToRow, candidateToAd, promotedAdId, type Candidate, type CandidateStatus } from "@/lib/candidates";
import { supabaseConfigured } from "@/lib/auth";
import { restCount, supabaseRest } from "@/lib/supabase-rest";
import { invalidateCache } from "@/lib/store";
import { tasteReady } from "@/lib/taste";
import { validateAd } from "@/lib/validate";

function asCandidate(row: Record<string, unknown>): Candidate {
  return {
    id: String(row.id),
    status: (row.status as CandidateStatus) || "pending",
    company: String(row.company ?? ""),
    company_url: row.company_url == null ? null : String(row.company_url),
    platform: row.platform === "Meta" ? "Meta" : "LinkedIn",
    source_url: String(row.source_url ?? ""),
    platform_ad_id: row.platform_ad_id == null ? null : String(row.platform_ad_id),
    format: row.format == null ? null : String(row.format),
    media_type: row.media_type == null ? null : String(row.media_type),
    storage_key: row.storage_key == null ? null : String(row.storage_key),
    width: row.width == null ? null : Number(row.width),
    height: row.height == null ? null : Number(row.height),
    crop_top: row.crop_top == null ? null : Number(row.crop_top),
    crop_right: row.crop_right == null ? null : Number(row.crop_right),
    crop_bottom: row.crop_bottom == null ? null : Number(row.crop_bottom),
    crop_left: row.crop_left == null ? null : Number(row.crop_left),
    hook: row.hook == null ? null : String(row.hook),
    intro_text: row.intro_text == null ? null : String(row.intro_text),
    cta: row.cta == null ? null : String(row.cta),
    archetype_no: row.archetype_no == null ? null : Number(row.archetype_no),
    hook_type: row.hook_type == null ? null : String(row.hook_type),
    industry: row.industry == null ? null : String(row.industry),
    visual_elements: Array.isArray(row.visual_elements) ? row.visual_elements.map(String) : [],
    tags: row.tags && typeof row.tags === "object" ? row.tags as Record<string, unknown> : {},
    quality_score: row.quality_score == null ? null : Number(row.quality_score),
    taste_score: row.taste_score == null ? null : Number(row.taste_score),
    fast_track: row.fast_track === true,
    image_quality_score: row.image_quality_score == null ? null : Number(row.image_quality_score),
    image_quality_flags: Array.isArray(row.image_quality_flags) ? row.image_quality_flags.map(String) : [],
    slop_score: row.slop_score == null ? null : Number(row.slop_score),
    slop_traits: Array.isArray(row.slop_traits) ? row.slop_traits.map(String) : [],
    why_good: row.why_good == null ? null : String(row.why_good),
    b2b_saas_evidence: row.b2b_saas_evidence == null ? null : String(row.b2b_saas_evidence),
    found_by: row.found_by == null ? null : String(row.found_by),
    found_at: row.found_at == null ? null : String(row.found_at),
    reviewed_at: row.reviewed_at == null ? null : String(row.reviewed_at),
    review_note: row.review_note == null ? null : String(row.review_note),
    promoted_ad_id: row.promoted_ad_id == null ? null : String(row.promoted_ad_id),
  };
}

export async function pendingCandidateCount(): Promise<number | null> {
  return restCount("ad_candidates", "status=eq.pending");
}

export async function candidateCounts(): Promise<Record<CandidateStatus, number>> {
  const [pending, approved, rejected] = await Promise.all([
    restCount("ad_candidates", "status=eq.pending"),
    restCount("ad_candidates", "status=eq.approved"),
    restCount("ad_candidates", "status=eq.rejected"),
  ]);
  return { pending: pending ?? 0, approved: approved ?? 0, rejected: rejected ?? 0 };
}

export async function listCandidates(options: {
  status: CandidateStatus;
  platform?: string | null;
  archetype?: number | null;
}): Promise<Candidate[]> {
  const params = new URLSearchParams();
  params.set("select", "*");
  params.set("status", `eq.${options.status}`);
  const [positive, negative] = await Promise.all([
    restCount("taste_examples", "polarity=eq.positive"),
    restCount("taste_examples", "polarity=eq.negative"),
  ]);
  const ranked = tasteReady(positive ?? 0, negative ?? 0);
  params.set(
    "order",
    ranked ? "fast_track.desc,taste_score.desc.nullslast,found_at.desc" : "fast_track.desc,found_at.desc",
  );
  params.set("limit", "2000");
  if (options.platform) params.set("platform", `eq.${options.platform}`);
  if (options.archetype) params.set("archetype_no", `eq.${options.archetype}`);
  const { data } = await supabaseRest<Record<string, unknown>[]>(`ad_candidates?${params.toString()}`);
  return (data ?? []).map(asCandidate);
}

function chunks<T>(values: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let offset = 0; offset < values.length; offset += size) groups.push(values.slice(offset, offset + size));
  return groups;
}

async function loadCandidates(ids: string[]): Promise<Candidate[]> {
  const rows: Candidate[] = [];
  for (const group of chunks(ids, 80)) {
    const list = group.join(",");
    const { data } = await supabaseRest<Record<string, unknown>[]>(`ad_candidates?id=in.(${list})&select=*`);
    rows.push(...(data ?? []).map(asCandidate));
  }
  return rows;
}

async function rememberTaste(items: Candidate[], polarity: "positive" | "negative"): Promise<void> {
  const rows = items.map((item) => ({ candidate_id: item.id, polarity, company: item.company }));
  for (const group of chunks(rows, 100)) {
    await supabaseRest("taste_examples?on_conflict=candidate_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(group),
    });
  }
}

async function forgetTaste(ids: string[]): Promise<void> {
  for (const group of chunks(ids, 80)) {
    await supabaseRest(`taste_examples?candidate_id=in.(${group.join(",")})`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
  }
}

async function refreshTaste(): Promise<void> {
  await supabaseRest("rpc/refresh_taste_scores", { method: "POST", body: "{}" });
}

export async function reviewCandidates(
  ids: string[],
  action: "approve" | "reject" | "restore",
  note: string | null,
  refresh = true,
  approver: string | null = null,
): Promise<void> {
  if (!supabaseConfigured()) throw new Error("Supabase is not configured.");
  if (!ids.length) return;
  const candidates = await loadCandidates(ids);
  const reviewedAt = new Date().toISOString();
  if (action === "restore") {
    for (const group of chunks(candidates, 80)) {
      const promoted = group.map((item) => promotedAdId(item.id)).join(",");
      await supabaseRest(`ads?id=in.(${promoted})`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
      await supabaseRest(`ad_candidates?id=in.(${group.map((item) => item.id).join(",")})`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          status: "pending",
          reviewed_at: null,
          review_note: null,
          promoted_ad_id: null,
        }),
      });
    }
    await forgetTaste(candidates.map((item) => item.id));
    if (refresh) await refreshTaste();
    invalidateCache();
    return;
  }
  if (action === "approve") {
    if (!approver?.trim()) throw new Error("Sign in is required to publish an ad.");
    const fresh = candidates.filter((item) => item.status !== "approved");
    for (const item of fresh) {
      const ad = candidateToAd(item);
      const errors = validateAd(ad);
      if (errors.length) throw new Error(errors.join(" "));
      await supabaseRest("rpc/publish_inbox_approval", {
        method: "POST",
        body: JSON.stringify({
          candidate_id: item.id,
          ad: { ...adToRow(ad), approved_by: approver.trim(), approved_at: reviewedAt },
          approver: approver.trim(),
          note,
        }),
      });
    }
    await rememberTaste(fresh, "positive");
  } else {
    const fresh = candidates.filter((item) => item.status !== "rejected");
    for (const group of chunks(fresh, 100)) {
      const list = group.map((item) => item.id).join(",");
      if (!list) continue;
      await supabaseRest(`ad_candidates?id=in.(${list})`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          status: "rejected",
          reviewed_at: reviewedAt,
          review_note: note,
        }),
      });
    }
    await rememberTaste(fresh, "negative");
  }
  if (refresh) await refreshTaste();
  invalidateCache();
}

/** One request from the inbox: approve keepers and reject the rest, then refresh taste once. */
export async function triageCandidates(approve: string[], reject: string[], note: string | null, approver: string | null = null): Promise<void> {
  if (!approve.length && !reject.length) return;
  if (approve.length) await reviewCandidates(approve, "approve", note, false, approver);
  if (reject.length) await reviewCandidates(reject, "reject", note, false);
  await refreshTaste();
  invalidateCache();
}

export async function listAdvertiserReviews(): Promise<AdvertiserReview[]> {
  if (!supabaseConfigured()) return [];
  const { data } = await supabaseRest<AdvertiserReview[]>(
    "advertiser_reviews?select=company_key,company,status&order=company.asc&limit=2000",
  );
  return data ?? [];
}

async function pendingByCompany(): Promise<{ id: string; company: string }[]> {
  const rows: { id: string; company: string }[] = [];
  for (let offset = 0; offset < 5000; offset += 1000) {
    const { data } = await supabaseRest<{ id: string; company: string }[]>(
      `ad_candidates?status=eq.pending&select=id,company&order=found_at.desc&limit=1000&offset=${offset}`,
    );
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  return rows;
}

async function saveAdvertiserReviews(rows: AdvertiserReview[]): Promise<void> {
  if (!rows.length) return;
  await supabaseRest("advertiser_reviews?on_conflict=company_key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows.map((row) => ({
      company_key: row.company_key,
      company: row.company,
      status: row.status,
      reviewed_at: new Date().toISOString(),
    }))),
  });
}

/** Allow publishes through the inbox approval path. Block rejects pending ads and records the brand. */
export async function reviewBrands(
  allow: AdvertiserReview[],
  block: AdvertiserReview[],
  note: string | null,
  approver: string | null,
): Promise<void> {
  const allowKeys = new Set(allow.map((row) => row.company_key));
  const blockKeys = new Set(block.map((row) => row.company_key));
  const pending = await pendingByCompany();
  const allowIds = pending.filter((row) => allowKeys.has(companyKey(row.company))).map((row) => row.id);
  const blockIds = pending.filter((row) => blockKeys.has(companyKey(row.company))).map((row) => row.id);
  if (allowIds.length) await reviewCandidates(allowIds, "approve", note, false, approver);
  if (blockIds.length) await reviewCandidates(blockIds, "reject", note, false);
  await saveAdvertiserReviews([...allow, ...block]);
  await refreshTaste();
  invalidateCache();
}

export async function restoreAdvertiserReviews(rows: AdvertiserReview[]): Promise<void> {
  await saveAdvertiserReviews(rows);
}
