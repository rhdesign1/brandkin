import { currentUser } from "@clerk/nextjs/server";
import { clerkConfigured } from "@/lib/auth";
import { parsePlan, type Plan } from "@/lib/plan";
import { sessionUserId } from "@/lib/session";
import { supabaseConfigured } from "@/lib/auth";
import { supabaseRest } from "@/lib/supabase-rest";

export type Actor = { userId: string; plan: Plan };

async function planFromClerk(): Promise<Plan | null> {
  try {
    const user = await currentUser();
    return parsePlan(user?.publicMetadata?.plan);
  } catch {
    return null;
  }
}

async function planFromTable(userId: string): Promise<Plan | null> {
  if (!supabaseConfigured()) return null;
  try {
    const { data } = await supabaseRest<{ plan: string }[]>(
      `entitlements?user_id=eq.${encodeURIComponent(userId)}&select=plan&limit=1`,
    );
    return parsePlan(data?.[0]?.plan);
  } catch {
    return null;
  }
}

/** Signed-in plan. Clerk publicMetadata wins, then the entitlements table, then trial. */
export async function currentActor(): Promise<Actor | null> {
  if (!clerkConfigured()) return null;
  const userId = await sessionUserId();
  if (!userId) return null;
  const plan = (await planFromClerk()) ?? (await planFromTable(userId)) ?? "trial";
  return { userId, plan };
}
