import { clerkConfigured } from "@/lib/auth";
import { AccountPreview, AuthFrame, AuthSwitch } from "@/components/auth-screen";
import { signInClerkAppearance } from "@/lib/clerk-appearance";

export default async function SignInPage() {
  if (!clerkConfigured()) {
    return (
      <AuthFrame aside={<AuthSwitch prompt="New to Adkin?" label="Create an account" href="/sign-up" />}>
        <div className="plastic-buttons">
          <AccountPreview kind="signin" />
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">The library is not public. Add the Clerk keys, then sign in.</p>
      </AuthFrame>
    );
  }
  const { SignIn } = await import("@clerk/nextjs");
  return (
    <AuthFrame aside={<AuthSwitch prompt="New to Adkin?" label="Create an account" href="/sign-up" />}>
      <SignIn
        appearance={signInClerkAppearance}
        fallbackRedirectUrl="/"
        signUpUrl="/sign-up"
        forceRedirectUrl="/"
      />
    </AuthFrame>
  );
}
