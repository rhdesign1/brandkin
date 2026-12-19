"use client";

import { useState, type ReactNode } from "react";
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import Link from "next/link";
import { AuthCollage } from "@/components/auth-collage";
import { ProductMark } from "@/components/product-mark";
import { Button, Divider, FormField, TextInput } from "@/components/ws";
import { LinkButton } from "@wideset/react";

function Lockup() {
  return (
    <Link href="/" className="flex items-center gap-[10px]">
      <ProductMark />
      <span className="text-[16px] leading-[24px] font-semibold tracking-[-0.24px]">Adkin</span>
    </Link>
  );
}

/** Copyright and terms. Kept for pages that still want it; the auth screens carry terms in their own copy. */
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

/** "New to Adkin? Create an account" and its mirror, at the right end of the top bar. */
export function AuthSwitch({ prompt, label, href, onClick }: { prompt: string; label: string; href?: string; onClick?: () => void }) {
  return (
    <p className="typography-body-md flex items-center gap-ws-5 text-ws-static-subtle">
      <span className="max-sm:hidden">{prompt}</span>
      {href ? (
        <LinkButton href={href} underlined className="text-ws-static-strong">{label}</LinkButton>
      ) : (
        <LinkButton asChild underlined className="text-ws-static-strong"><button type="button" onClick={onClick}>{label}</button></LinkButton>
      )}
    </p>
  );
}

/** Sign in, sign up and verify: a top bar, the form centred in the left half, the wall of ads filling the right half. */
export function AuthFrame({ aside, children }: { aside?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="adkin-flow flex min-h-screen flex-col bg-ws-static-container text-ws-static-strong">
      <header className="flex h-[64px] shrink-0 items-center justify-between gap-ws-9 border-b border-ws-static-subtle px-ws-14">
        <Lockup />
        {aside}
      </header>
      <div className="grid min-h-0 flex-1 md:grid-cols-2">
        <main className="flex min-w-0 items-center justify-center px-ws-12 py-ws-14">
          <div className="auth-clerk relative w-full max-w-[400px]">{children}</div>
        </main>
        <div className="relative overflow-hidden max-md:hidden">
          <div className="absolute inset-0"><AuthCollage /></div>
        </div>
      </div>
    </div>
  );
}

const ShowIcon = hi(ViewIcon);
const HideIcon = hi(ViewOffSlashIcon);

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
  const [shown, setShown] = useState(false);
  return (
    <form className="w-full" onSubmit={(event) => { event.preventDefault(); onContinue?.(); }}>
      <h1 className="text-[28px] leading-[34px] font-medium">
        {verify ? "Check your email" : signup ? "Create your account" : "Sign in to Adkin"}
      </h1>
      {verify ? <p className="typography-body-sm mt-ws-5 text-ws-static-subtle">We sent a 6-digit code to <span className="font-medium text-ws-static-strong">you@company.com</span>.</p> : null}
      {verify ? (
        <fieldset className="mt-ws-14">
          <legend className="typography-label-sm mb-ws-5">Verification code</legend>
          <div className="grid grid-cols-6 gap-ws-5">
            {Array.from({ length: 6 }, (_, index) => (
              <input
                key={index}
                aria-label={`Digit ${index + 1}`}
                inputMode="numeric"
                maxLength={1}
                autoComplete={index === 0 ? "one-time-code" : "off"}
                className="h-[56px] min-w-0 rounded-[8px] bg-ws-static-container text-center text-[22px] leading-[28px] shadow-[inset_0_0_0_1px_var(--ws-static-stroke-base)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ws-static-stroke-strong)]"
              />
            ))}
          </div>
        </fieldset>
      ) : (
        <>
          <Button type="button" size="lg" preset="border" variant="secondary" className="mt-ws-14 w-full rounded-ws-control-full" onClick={() => onContinue?.()}>
            <GoogleMark /> {signup ? "Sign up with Google" : "Continue with Google"}
          </Button>
          <div className="auth-divider my-ws-12"><Divider text="OR" /></div>
          <FormField label="Work email">
            <TextInput size="lg" aria-label="Work email" type="email" placeholder="you@company.com" />
          </FormField>
          {signup ? (
            <div className="mt-ws-9">
              <FormField label="Password">
                <TextInput size="lg">
                  <TextInput.Input aria-label="Password" type={shown ? "text" : "password"} placeholder="At least 8 characters" />
                  <TextInput.Suffix inner>
                    <TextInput.IconButton type="button" icon={shown ? HideIcon : ShowIcon} aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)} />
                  </TextInput.Suffix>
                </TextInput>
              </FormField>
            </div>
          ) : null}
          {signup ? (
            <p className="mt-ws-12 text-[13px] leading-[18px] text-ws-static-subtle">
              By creating an account, you accept our <Link href="/terms" target="_blank" className="text-ws-static-strong underline underline-offset-[3px]">Terms</Link> and <Link href="/terms" target="_blank" className="text-ws-static-strong underline underline-offset-[3px]">Privacy Policy</Link>.
            </p>
          ) : null}
        </>
      )}
      <Button type="submit" size="lg" className="mt-ws-12 w-full rounded-ws-control-full">{verify ? "Verify and continue" : signup ? "Create account" : "Continue"}</Button>
      {verify ? (
        <p className="typography-body-sm mt-[20px] flex items-center justify-center gap-ws-3 text-ws-static-subtle">
          Wrong address?
          <LinkButton asChild underlined className="text-ws-static-strong"><button type="button" onClick={() => onAlternate?.()}>Use a different email</button></LinkButton>
        </p>
      ) : signup ? null : <p className="mt-[20px] text-[13px] leading-[18px] text-ws-static-subtle">We&apos;ll send you a sign-in code.</p>}
    </form>
  );
}
