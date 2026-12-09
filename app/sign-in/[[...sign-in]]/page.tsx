import { clerkConfigured } from "@/lib/auth";
import { AccountPreview, AuthFrame } from "@/components/auth-screen";
import { brandkinClerkAppearance } from "@/lib/clerk-appearance";
import Link from "next/link";

export default async function SignInPage() {
  const footer = (
    <Link href="/terms" className="text-sm text-[#737373] underline underline-offset-[3px] transition-colors hover:text-[#0a0a0a]">
      Terms of use
    </Link>
  );
  if (!clerkConfigured()) {
    return (
      <AuthFrame footer={footer}>
        <AccountPreview kind="signin" />
        <p className="mt-4 text-center text-sm text-muted-foreground">The library is not public. Add the Clerk keys, then sign in.</p>
      </AuthFrame>
    );
  }
  const { SignIn } = await import("@clerk/nextjs");
  return (
    <AuthFrame footer={footer}>
      <SignIn
        appearance={brandkinClerkAppearance}
        fallbackRedirectUrl="/"
        signUpUrl="/sign-up"
        forceRedirectUrl="/"
      />
    </AuthFrame>
  );
}
