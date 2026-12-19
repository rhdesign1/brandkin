import { clerkConfigured } from "@/lib/auth";
import { AccountPreview, AuthFrame } from "@/components/auth-screen";
import { brandkinClerkAppearance } from "@/lib/clerk-appearance";
import Link from "next/link";

export default async function SignUpPage() {
  const aside = <Link href="/sign-in" className="text-sm text-[#737373] underline underline-offset-[3px] transition-colors hover:text-[#0a0a0a]">Sign in</Link>;
  if (!clerkConfigured()) {
    return (
      <AuthFrame aside={aside}>
        <AccountPreview kind="signup" />
        <p className="mt-4 text-center text-sm text-[#737373]">Add the Clerk keys to create accounts. New accounts start on trial. This screen does not create a user.</p>
      </AuthFrame>
    );
  }
  const { SignUp } = await import("@clerk/nextjs");
  return (
    <AuthFrame aside={aside}>
      <SignUp
        appearance={brandkinClerkAppearance}
        forceRedirectUrl="/onboarding"
        signInUrl="/sign-in"
        fallbackRedirectUrl="/onboarding"
      />
    </AuthFrame>
  );
}
