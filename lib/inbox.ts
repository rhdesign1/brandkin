import { adToRow, candidateToAd, promotedAdId, type Candidate, type CandidateStatus } from "@/lib/candidates";
import { supabaseConfigured } from "@/lib/auth";
import { restCount, supabaseRest } from "@/lib/supabase-rest";
import { invalidateCache } from "@/lib/store";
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
  params.set("order", "found_at.desc");
  params.set("limit", "500");
  if (options.platform) params.set("platform", `eq.${options.platform}`);
  if (options.archetype) params.set("archetype_no", `eq.${options.archetype}`);
  const { data } = await supabaseRest<Record<string, unknown>[]>(`ad_candidates?${params.toString()}`);
  return (data ?? []).map(asCandidate);
}

export async function reviewCandidates(ids: string[], action: "approve" | "reject" | "restore", note: string | null): Promise<void> {
  if (!supabaseConfigured()) throw new Error("Supabase is not configured.");
  if (!ids.length) return;
  const list = ids.join(",");
  const { data } = await supabaseRest<Record<string, unknown>[]>(`ad_candidates?id=in.(${list})&select=*`);
  const candidates = (data ?? []).map(asCandidate);
  const reviewedAt = new Date().toISOString();
  if (action === "restore") {
    await Promise.all(candidates.map(async (item) => {
      await supabaseRest(`ads?id=eq.${encodeURIComponent(promotedAdId(item.id))}`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
      await supabaseRest(`ad_candidates?id=eq.${item.id}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          status: "pending",
          reviewed_at: null,
          review_note: null,
          promoted_ad_id: null,
        }),
      });
    }));
    invalidateCache();
    return;
  }
  if (action === "approve") {
    const fresh = candidates.filter((item) => item.status !== "approved");
    const rows = fresh.map((item) => {
      const ad = candidateToAd(item);
      const errors = validateAd(ad);
      if (errors.length) throw new Error(errors.join(" "));
      return adToRow(ad);
    });
    if (rows.length) {
      await supabaseRest("ads", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(rows),
      });
    }
    await Promise.all(fresh.map((item) => supabaseRest(`ad_candidates?id=eq.${item.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        status: "approved",
        reviewed_at: reviewedAt,
        review_note: note,
        promoted_ad_id: promotedAdId(item.id),
      }),
    })));
  } else {
    await Promise.all(candidates.filter((item) => item.status !== "rejected").map((item) => supabaseRest(`ad_candidates?id=eq.${item.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        status: "rejected",
        reviewed_at: reviewedAt,
        review_note: note,
      }),
    })));
  }
  invalidateCache();
}
