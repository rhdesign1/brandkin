import { NextResponse } from "next/server";
import { isEnvAdmin } from "@/lib/admin-env";
import { cappedPageSize, MEDIA_SIGNED_TTL_SECONDS } from "@/lib/api-access";
import { recordAndLimit } from "@/lib/api-log";
import { findActiveKey } from "@/lib/api-keys";
import { defaultFilters } from "@/lib/filters";
import { signedMediaUrl } from "@/lib/media";
import { capabilities, parsePlan } from "@/lib/plan";
import { queryLibrary } from "@/lib/store";
import { supabaseConfigured } from "@/lib/auth";
import { supabaseRest } from "@/lib/supabase-rest";

export const dynamic = "force-dynamic";

function bearer(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
}

function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || null;
}

export async function GET(request: Request) {
  const secret = bearer(request);
  if (!secret) return NextResponse.json({ error: "API key is required." }, { status: 401 });
  const key = await findActiveKey(secret).catch(() => null);
  if (!key) return NextResponse.json({ error: "API key is required." }, { status: 401 });
  let plan = parsePlan(null);
  if (supabaseConfigured()) {
    const { data } = await supabaseRest<{ plan: string }[]>(
      `entitlements?user_id=eq.${encodeURIComponent(key.user_id)}&select=plan&limit=1`,
    ).catch(() => ({ data: [] as { plan: string }[] }));
    plan = parsePlan(data?.[0]?.plan);
  }
  if (isEnvAdmin({ userId: key.user_id })) plan = "admin";
  if (!plan || !capabilities(plan).mcp) {
    return NextResponse.json({ error: "This plan cannot use the API." }, { status: 403 });
  }
  const url = new URL(request.url);
  const pageSize = cappedPageSize(url.searchParams.get("limit"));
  if (pageSize == null) return NextResponse.json({ error: "Page size is capped at 24." }, { status: 400 });
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
  const result = await queryLibrary({ ...defaultFilters(), page }, { counts: false, pageSize });
  const decision = await recordAndLimit({
    userId: key.user_id,
    keyId: key.id,
    route: "/api/v1/library",
    adIds: result.ads.map((ad) => ad.id),
    ip: clientIp(request),
  }).catch(() => ({ limited: false, anomaly: false }));
  if (decision.limited) return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  const ads = await Promise.all(result.ads.map(async (ad) => ({
    id: ad.id,
    company: ad.company,
    platform: ad.platform,
    format: ad.format,
    hook: ad.hook,
    imageUrl: ad.storageKey ? await signedMediaUrl(ad.storageKey, MEDIA_SIGNED_TTL_SECONDS) : null,
  })));
  return NextResponse.json({
    page: result.page,
    pageSize,
    total: result.total,
    anomaly: decision.anomaly,
    ads,
  });
}
