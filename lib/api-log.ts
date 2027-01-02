import { accessDecision } from "@/lib/api-access";
import { restCount, supabaseRest } from "@/lib/supabase-rest";

export async function recordAndLimit(input: {
  userId: string;
  keyId: string;
  route: string;
  adIds: string[];
  ip: string | null;
}): Promise<{ limited: boolean; anomaly: boolean }> {
  const now = Date.now();
  const minuteAgo = new Date(now - 60_000).toISOString();
  const dayAgo = new Date(now - 86_400_000).toISOString();
  const hourAgo = new Date(now - 3_600_000).toISOString();
  const keyFilter = `key_id=eq.${input.keyId}`;
  const [minuteCount, dayCount, recent] = await Promise.all([
    restCount("api_access_log", `${keyFilter}&created_at=gte.${encodeURIComponent(minuteAgo)}`),
    restCount("api_access_log", `${keyFilter}&created_at=gte.${encodeURIComponent(dayAgo)}`),
    supabaseRest<{ ad_id: string | null }[]>(
      `api_access_log?${keyFilter}&created_at=gte.${encodeURIComponent(hourAgo)}&ad_id=not.is.null&select=ad_id&limit=500`,
    ),
  ]);
  const distinct = new Set((recent.data ?? []).map((row) => row.ad_id).filter((id): id is string => Boolean(id)));
  for (const id of input.adIds) distinct.add(id);
  const decision = accessDecision({
    minuteCount: minuteCount ?? 0,
    dayCount: dayCount ?? 0,
    distinctAdsThisHour: distinct.size,
  });
  if (decision.limited) return decision;
  const rows = [
    { user_id: input.userId, key_id: input.keyId, route: input.route, ad_id: null, ip: input.ip, anomaly: decision.anomaly },
    ...input.adIds.map((adId) => ({
      user_id: input.userId,
      key_id: input.keyId,
      route: input.route,
      ad_id: adId,
      ip: input.ip,
      anomaly: decision.anomaly,
    })),
  ];
  await supabaseRest("api_access_log", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(rows),
  });
  return decision;
}
