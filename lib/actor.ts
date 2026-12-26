import { currentUser } from "@clerk/nextjs/server";
import { isEnvAdmin, isEnvPro, verifiedEmails } from "@/lib/admin-env";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import { parsePlan, type Plan } from "@/lib/plan";
import { sessionUserId } from "@/lib/session";
import { supabaseRest } from "@/lib/supabase-rest";

export type Actor = { userId: string; plan: Plan };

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

/** Signed-in plan. An env admin is admin. Otherwise Clerk publicMetadata wins, then the entitlements table, then trial; a trial listed in PRO_EMAILS is pro. */
export async function currentActor(): Promise<Actor | null> {
  if (!clerkConfigured()) return null;
  const userId = await sessionUserId();
  if (!userId) return null;
  let emails: string[] = [];
  let clerkPlan: Plan | null = null;
  try {
    const user = await currentUser();
    emails = verifiedEmails(user);
    clerkPlan = parsePlan(user?.publicMetadata?.plan);
  } catch {
    clerkPlan = null;
  }
  if (isEnvAdmin({ userId, emails })) return { userId, plan: "admin" };
  const plan = clerkPlan ?? (await planFromTable(userId)) ?? "trial";
  // A listed email lifts a trial to pro; it never lowers a plan someone already has.
  if (plan === "trial" && isEnvPro({ userId, emails })) return { userId, plan: "pro" };
  return { userId, plan };
}
