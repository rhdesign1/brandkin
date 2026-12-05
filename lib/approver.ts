import { auth, currentUser } from "@clerk/nextjs/server";
import { clerkConfigured } from "@/lib/auth";

/** The signed-in admin, recorded on every ad published from the inbox. */
export async function requireApprover(): Promise<string> {
  if (!clerkConfigured()) throw new Error("Sign in is required to publish an ad.");
  const { userId } = await auth();
  if (!userId) throw new Error("Sign in is required to publish an ad.");
  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  return email ? `${email} (${userId})` : userId;
}
