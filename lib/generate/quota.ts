import { supabaseConfigured } from "@/lib/auth";
import type { Plan } from "@/lib/plan";
import { supabaseRest } from "@/lib/supabase-rest";

export function dailyLimit(plan: Plan): number {
  if (plan === "admin") return 40;
  if (plan === "pro") return 8;
  return 0;
}

export type Quota = { used: number; limit: number };

const today = () => new Date().toISOString().slice(0, 10);

/** What this server has counted. It stands in while the table is missing or cannot be reached, and is lost with the server. */
const counted = new Map<string, number>();
const keyOf = (userId: string, day: string) => `${userId}:${day}`;

function countHere(userId: string, day: string, limit: number): number | null {
  const used = counted.get(keyOf(userId, day)) ?? 0;
  if (used >= limit) return null;
  counted.set(keyOf(userId, day), used + 1);
  return used + 1;
}

/** The runs used today, for showing. */
export async function quotaSnapshot(userId: string, plan: Plan, day = today()): Promise<Quota> {
  const limit = dailyLimit(plan);
  const here = counted.get(keyOf(userId, day)) ?? 0;
  if (!supabaseConfigured()) return { used: here, limit };
  const used = await supabaseRest<{ used: number }[]>(`generation_quota?user_id=eq.${encodeURIComponent(userId)}&day=eq.${day}&select=used`).then(({ data }) => data[0]?.used ?? 0, () => here);
  return { used, limit };
}

/** Reserves one generation run. Hooks and kit edits do not count. */
export async function takeRun(userId: string, plan: Plan, day = today()): Promise<Quota & { ok: boolean }> {
  const limit = dailyLimit(plan);
  let used: number | null;
  try {
    if (!supabaseConfigured()) throw new Error("not configured");
    used = (await supabaseRest<number | null>("rpc/take_generation_run", { method: "POST", body: JSON.stringify({ for_user: userId, for_day: day, most: limit }) })).data ?? null;
    if (used !== null) counted.set(keyOf(userId, day), used);
  } catch (error) {
    if (supabaseConfigured()) console.warn("[quota] counted in memory:", error instanceof Error ? error.message.slice(0, 200) : error);
    used = countHere(userId, day, limit);
  }
  return used === null ? { ok: false, used: limit, limit } : { ok: true, used, limit };
}
