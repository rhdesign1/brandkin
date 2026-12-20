import { signedInActor } from "@/lib/generate/access";
import type { Plan } from "@/lib/plan";
import { radarStorage } from "@/lib/radar/store";

/** Any signed-in account may use the radar; the plan sets how many competitors it watches. */
export async function radarActor(): Promise<{ userId: string; plan: Plan } | { error: string; status: number }> {
  const actor = await signedInActor();
  if ("error" in actor) return actor;
  if (!radarStorage()) return { error: "The radar needs Supabase.", status: 503 };
  return actor;
}
