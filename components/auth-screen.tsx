"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AuthCollage } from "@/components/auth-collage";
import { ProductMark } from "@/components/product-mark";
import { Button, Divider, FormField, TextInput } from "@/components/ws";
import { LinkButton } from "@wideset/react";
import { Mail01Icon, SquareLock01Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";

function Lockup() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <ProductMark />
      <span className="text-[16px] font-medium tracking-[-0.015em]">Adkin</span>
    </Link>
  );
}

/** Copyright and terms, pinned to the bottom of the sign-in and sign-up column. */
export function AuthFooter({ newTab = false }: { newTab?: boolean }) {
  return (
    <footer className="flex items-center justify-between gap-ws-9 text-ws-static-subtle">
      <p className="typography-body-sm">© {new Date().getFullYear()} Adkin</p>
      <LinkButton href="/terms" variant="secondary" size="sm" {...(newTab ? { target: "_blank", rel: "noreferrer" } : {})}>
        Terms of use
      </LinkButton>
    </footer>
  );
}

export function AuthFrame({ aside, footer, children }: { aside?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#fafafa] text-[#0a0a0a] md:grid-cols-2 md:p-3 xl:grid-cols-[1fr_820px]">
      <div className="flex min-h-screen flex-col px-7 py-5 md:min-h-[calc(100vh-24px)]">
        <div className="flex items-center justify-between">
          <Lockup />
          {aside}
        </div>
        <div className="auth-clerk mx-auto my-auto w-full max-w-[380px] py-16">{children}</div>
        {footer ?? <AuthFooter />}
      </div>
      <div className="min-h-[calc(100vh-24px)] max-md:hidden">
        <AuthCollage />
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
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
  const alternate = signup ? ["Already have an account?", "Sign in"] : verify ? ["Wrong address?", "Use a different email"] : ["Don't have an account?", "Sign up"];
  return (
    <form className="w-full" onSubmit={(event) => { event.preventDefault(); onContinue?.(); }}>
      <h1 className="text-[32px] leading-[38px] font-medium tracking-[-0.02em]">
        {verify ? "Check your email" : signup ? "Create your account" : "Sign in to Adkin"}
      </h1>
      {verify ? <p className="typography-body-sm text-ws-static-subtle mt-ws-4">We sent a code to your email.</p> : null}
      {verify ? (
        <div className="mt-ws-14"><TextInput size="lg" aria-label="Email verification code" placeholder="Email code" /></div>
      ) : (
        <>
          <Button type="button" size="lg" preset="border" variant="secondary" className="mt-ws-14 w-full rounded-ws-control-full" onClick={() => onContinue?.()}>
            <GoogleMark /> Continue with Google
          </Button>
          <div className="my-ws-12"><Divider text="or" /></div>
          <FormField label="Email">
            <TextInput size="lg">
              <TextInput.Prefix inner>
                <TextInput.Icon icon={hi(Mail01Icon)} />
              </TextInput.Prefix>
              <TextInput.Input aria-label="Email address" type="email" placeholder="you@company.com" />
            </TextInput>
          </FormField>
          {signup ? (
            <div className="mt-ws-9">
              <FormField label="Password">
                <TextInput size="lg">
                  <TextInput.Prefix inner>
                    <TextInput.Icon icon={hi(SquareLock01Icon)} />
                  </TextInput.Prefix>
                  <TextInput.Input aria-label="Password" type="password" placeholder="Password" />
                </TextInput>
              </FormField>
            </div>
          ) : null}
        </>
      )}
      <Button type="submit" size="lg" className="mt-ws-12 w-full rounded-ws-control-full">{verify ? "Verify and continue" : "Continue"}</Button>
      <p className="typography-body-md text-ws-static-subtle mt-ws-9 flex items-center justify-center gap-ws-3">
        {alternate[0]}
        <LinkButton asChild><button type="button" onClick={() => onAlternate?.()}>{alternate[1]}</button></LinkButton>
      </p>
    </form>
  );
}
