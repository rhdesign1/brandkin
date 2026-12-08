import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { providerStatus } from "@/lib/generate/providers";
import { capabilities, type Plan } from "@/lib/plan";

/** Any signed-in account, including trial. Brand-kit onboarding uses this. Generation does not. */
export async function signedInActor(): Promise<{ userId: string; plan: Plan } | { error: string; status: number }> {
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "production") return { error: "Sign in is required.", status: 401 };
    return { userId: "local", plan: "admin" };
  }
  const actor = await currentActor();
  if (!actor) return { error: "Sign in is required.", status: 401 };
  return actor;
}

export async function generationActor(): Promise<{ userId: string; plan: Plan } | { error: string; status: number }> {
  const mockOnly = providerStatus().copy === "mock" && providerStatus().image === "mock";
  if (!clerkConfigured() || (process.env.NODE_ENV !== "production" && mockOnly)) {
    const actor = clerkConfigured() ? await currentActor() : null;
    if (actor && !capabilities(actor.plan).generate) return { error: "Generation needs a pro or admin plan.", status: 403 };
    if (actor) return actor;
    if (process.env.NODE_ENV === "production") return { error: "Sign in is required.", status: 401 };
    return { userId: "local", plan: "admin" };
  }
  const actor = await currentActor();
  if (!actor) return { error: "Sign in is required.", status: 401 };
  if (!capabilities(actor.plan).generate) return { error: "Generation needs a pro or admin plan.", status: 403 };
  return actor;
}
