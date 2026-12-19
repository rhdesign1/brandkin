import { clerkConfigured } from "@/lib/auth";
import { AccountPreview, AuthFrame, AuthSwitch } from "@/components/auth-screen";
import { brandkinClerkAppearance } from "@/lib/clerk-appearance";
import { AuthClerkExtras } from "@/components/auth-clerk-extras";

export default async function SignUpPage() {
  const aside = <AuthSwitch prompt="Already have an account?" label="Sign in" href="/sign-in" />;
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
      <AuthClerkExtras />
    </AuthFrame>
  );
}
