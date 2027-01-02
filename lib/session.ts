import { auth } from "@clerk/nextjs/server";
import { clerkConfigured } from "@/lib/auth";

export async function sessionUserId(): Promise<string | null> {
  if (!clerkConfigured()) return null;
  try {
    const { userId } = await auth();
    return userId;
  } catch {
    return null;
  }
}
