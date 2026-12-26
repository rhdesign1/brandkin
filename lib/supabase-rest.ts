import { supabaseConfigured, supabaseUrl } from "@/lib/auth";

function serviceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

export async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<{ data: T; response: Response }> {
  if (!supabaseConfigured()) throw new Error("Supabase is not configured.");
  const response = await fetch(`${supabaseUrl()!.replace(/\/$/, "")}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      apikey: serviceKey(),
      Authorization: `Bearer ${serviceKey()}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 400);
    throw new Error(detail || `Supabase request failed (${response.status}).`);
  }
  if (response.status === 204) return { data: undefined as T, response };
  const text = await response.text();
  return { data: (text ? JSON.parse(text) : undefined) as T, response };
}

const AD_COLUMNS = [
  "id", "source", "source_origin", "source_url", "ad_platform_url", "linkedin_ad_id", "platform_ad_id",
  "source_file", "storage_key", "media_available", "rights_note", "training_allowed", "company", "platform",
  "format", "media_type", "width", "height", "crop_top", "crop_right", "crop_bottom", "crop_left", "duration_s", "archetype_no", "archetype_confidence",
  "secondary_archetype", "hook", "intro_text", "cta", "ocr_text", "visual_description", "visual_elements",
  "industry", "notes", "hook_type", "hook_type_2", "offer_type", "funnel_stage", "layout", "background_style",
  "typography_style", "text_density", "cta_type", "industry_code", "advertiser_stage", "video_style",
  "aspect_ratio", "persona_tags", "proof_tags", "visual_tags", "color_tags", "tone_tags", "quality_flags",
  "palette_hex", "first_seen", "last_seen", "verified_visually", "quality_score", "review_status",
  "approved_by", "approved_at", "slop_score", "slop_traits",
  "tagged_by", "variant_of", "date_added",
].join(",");

export async function fetchAllAds(): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 20_000; offset += pageSize) {
    const { data } = await supabaseRest<Record<string, unknown>[]>(
      `ads?select=${AD_COLUMNS}&order=id.asc&limit=${pageSize}&offset=${offset}`,
    );
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

export async function restCount(table: string, filter: string): Promise<number | null> {
  if (!supabaseConfigured()) return null;
  const response = await fetch(
    `${supabaseUrl()!.replace(/\/$/, "")}/rest/v1/${table}?${filter}&select=id`,
    {
      cache: "no-store",
      headers: {
        apikey: serviceKey(),
        Authorization: `Bearer ${serviceKey()}`,
        Prefer: "count=exact",
        Range: "0-0",
      },
    },
  );
  if (!response.ok) return null;
  const range = response.headers.get("content-range");
  const total = range?.split("/")[1];
  if (!total || total === "*") return null;
  const count = Number(total);
  return Number.isFinite(count) ? count : null;
}
