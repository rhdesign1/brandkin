import { clerkConfigured } from "@/lib/auth";
import { AccountPreview, AuthFrame } from "@/components/auth-screen";
import { brandkinClerkAppearance } from "@/lib/clerk-appearance";
import { loadCollage } from "@/lib/collage";
import Link from "next/link";

export default async function SignInPage() {
  const ads = await loadCollage();
  const aside = (
    <span className="flex items-center gap-4">
      <Link href="/terms" className="text-sm text-foreground/70 underline">Terms of use</Link>
      <Link href="/sign-up" className="text-sm text-foreground/70 underline">Sign up</Link>
    </span>
  );
  if (!clerkConfigured()) {
    return (
      <AuthFrame aside={aside} ads={ads}>
        <AccountPreview kind="signin" />
        <p className="mt-4 text-center text-sm text-muted-foreground">The library is not public. Add the Clerk keys, then sign in.</p>
      </AuthFrame>
    );
  }
  const { SignIn } = await import("@clerk/nextjs");
  return (
    <AuthFrame aside={aside} ads={ads}>
      <SignIn
        appearance={brandkinClerkAppearance}
        fallbackRedirectUrl="/"
        signUpUrl="/sign-up"
        forceRedirectUrl="/"
      />
    </AuthFrame>
  );
}
