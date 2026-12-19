import { clerkConfigured } from "@/lib/auth";
import { AccountPreview, AuthFrame } from "@/components/auth-screen";
import { brandkinClerkAppearance } from "@/lib/clerk-appearance";

export default async function SignInPage() {
  if (!clerkConfigured()) {
    return (
      <AuthFrame>
        <AccountPreview kind="signin" />
        <p className="mt-4 text-center text-sm text-muted-foreground">The library is not public. Add the Clerk keys, then sign in.</p>
      </AuthFrame>
    );
  }
  const { SignIn } = await import("@clerk/nextjs");
  return (
    <AuthFrame>
      <SignIn
        appearance={brandkinClerkAppearance}
        fallbackRedirectUrl="/"
        signUpUrl="/sign-up"
        forceRedirectUrl="/"
      />
    </AuthFrame>
  );
}
