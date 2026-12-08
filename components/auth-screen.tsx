"use client";

import type { ReactNode } from "react";

export function AuthFrame({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[oklch(0.985_0.002_95)] text-foreground">
      <header className="flex items-center justify-between px-4 py-3 sm:px-8">
        <p className="text-sm font-medium tracking-tight">Brandkin</p>
        {aside}
      </header>
      <main className="grid flex-1 place-items-center px-4 pb-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <style>{`[data-localization-key="badge__developmentMode"]{display:none !important}`}</style>
    </div>
  );
}

export function AccountPreview({
  kind,
  onContinue,
  onAlternate,
}: {
  kind: "signup" | "signin" | "verify";
  onContinue?: () => void;
  onAlternate?: () => void;
}) {
  const signup = kind === "signup";
  const verify = kind === "verify";
  return (
    <form className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center" onSubmit={(event) => { event.preventDefault(); onContinue?.(); }}>
      <h1 className="text-center text-3xl font-medium tracking-tight">
        {verify ? "Check your email" : signup ? "Create your account" : "Sign in to Brandkin"}
      </h1>
      <p className="mt-2 text-center text-sm text-foreground/70">
        {verify
          ? "Clerk sends a code when this instance asks for one. This preview does not create an account or send mail."
          : signup
            ? "Welcome. The next step is your brand."
            : "Welcome back. The library stays closed until you sign in."}
      </p>
      {verify ? (
        <input aria-label="Email verification code" placeholder="Email code" className="mt-8 h-12 rounded-full border border-foreground/15 bg-white px-5 outline-none" />
      ) : (
        <>
          <button type="button" className="mt-8 h-12 rounded-full border border-foreground/15 bg-white text-sm" onClick={() => onContinue?.()}>Continue with Google</button>
          <p className="my-4 text-center text-xs text-foreground/40">or</p>
          <label className="text-sm font-medium">Email address
            <input aria-label="Email address" type="email" placeholder="Enter your email address" className="mt-1 h-12 w-full rounded-full border border-foreground/15 bg-white px-5 font-normal outline-none" />
          </label>
          {signup ? (
            <label className="mt-4 text-sm font-medium">Password
              <input aria-label="Password" type="password" placeholder="Create a password" className="mt-1 h-12 w-full rounded-full border border-foreground/15 bg-white px-5 font-normal outline-none" />
            </label>
          ) : null}
        </>
      )}
      <button type="submit" className="mt-6 h-12 rounded-full bg-brand text-sm font-semibold text-brand-foreground">{verify ? "Verify and continue" : "Continue"}</button>
      <button type="button" className="mt-4 text-center text-sm text-foreground/70 underline" onClick={() => onAlternate?.()}>
        {signup ? "Already have an account? Sign in" : verify ? "Use a different email" : "Don't have an account? Sign up"}
      </button>
    </form>
  );
}
