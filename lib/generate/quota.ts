import type { Plan } from "@/lib/plan";

export function dailyLimit(plan: Plan): number {
  if (plan === "admin") return 40;
  if (plan === "pro") return 8;
  return 0;
}

const used = new Map<string, number>();

function key(userId: string, day = new Date().toISOString().slice(0, 10)): string {
  return `${userId}:${day}`;
}

export function quotaSnapshot(userId: string, plan: Plan, day?: string): { used: number; limit: number } {
  return { used: used.get(key(userId, day)) ?? 0, limit: dailyLimit(plan) };
}

/** Reserves one generation run. Hooks and kit edits do not count. */
export function takeRun(userId: string, plan: Plan, day?: string): { ok: boolean; used: number; limit: number } {
  const limit = dailyLimit(plan);
  const id = key(userId, day);
  const current = used.get(id) ?? 0;
  if (current >= limit) return { ok: false, used: current, limit };
  used.set(id, current + 1);
  return { ok: true, used: current + 1, limit };
}
