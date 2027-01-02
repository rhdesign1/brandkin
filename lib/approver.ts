import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { capabilities } from "@/lib/plan";
import { sessionUserId } from "@/lib/session";

/** The signed-in admin, recorded on every ad published from the inbox. */
export async function requireApprover(): Promise<string> {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) {
    throw new Error("Sign in as an admin to publish an ad.");
  }
  if (!clerkConfigured()) throw new Error("Sign in is required to publish an ad.");
  const userId = await sessionUserId();
  if (!userId) throw new Error("Sign in is required to publish an ad.");
  const { currentUser } = await import("@clerk/nextjs/server");
  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  return email ? `${email} (${userId})` : userId;
}
