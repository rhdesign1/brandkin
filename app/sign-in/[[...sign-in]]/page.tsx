import { clerkConfigured } from "@/lib/auth";
import { AppRail } from "@/components/app-rail";

export default async function SignInPage() {
  if (!clerkConfigured()) {
    return (
      <>
        <AppRail />
        <div className="grid min-h-[70vh] place-items-center px-4 md:pl-16">
          <div className="w-full max-w-md rounded-2xl bg-card p-7 ring-1 ring-foreground/10">
            <h1 className="text-2xl tracking-tight">Sign-in is not configured</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Add <span className="font-mono">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</span> and <span className="font-mono">CLERK_SECRET_KEY</span>. Every route except sign-in and sign-up then requires a session.
            </p>
            <a href="/" className="mt-4 inline-block text-sm underline">Back to the library</a>
          </div>
        </div>
      </>
    );
  }
  const { SignIn } = await import("@clerk/nextjs");
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <SignIn />
    </div>
  );
}
