"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AuthCollage } from "@/components/auth-collage";

function Lockup() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="grid size-7 place-items-center rounded-lg bg-[#0a0a0a] pb-px text-[16px] leading-none font-semibold text-white">b</span>
      <span className="text-[16px] font-medium tracking-[-0.015em]">Brandkin</span>
    </Link>
  );
}

export function AuthFrame({ aside, footer, children }: { aside?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#fafafa] text-[#0a0a0a] lg:grid-cols-[1fr_820px] lg:p-3">
      <div className="flex min-h-screen flex-col px-7 py-5 lg:min-h-[calc(100vh-24px)]">
        <div className="flex items-center justify-between">
          <Lockup />
          {aside}
        </div>
        <div className="auth-clerk mx-auto w-full max-w-[380px] pt-16 lg:pt-[110px]">{children}</div>
        {footer ? <div className="mt-auto pt-16">{footer}</div> : null}
      </div>
      <div className="hidden min-h-[calc(100vh-24px)] lg:block">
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
  return (
    <form className="w-full" onSubmit={(event) => { event.preventDefault(); onContinue?.(); }}>
      <h1 className="text-[32px] leading-[38px] font-medium tracking-[-0.02em]">
        {verify ? "Check your email" : signup ? "Create your account" : "Sign in to Brandkin"}
      </h1>
      {verify ? <p className="mt-2 text-sm text-[#737373]">We sent a code to your email.</p> : null}
      {verify ? (
        <input aria-label="Email verification code" placeholder="Email code" className="mt-7 h-11 w-full rounded-[10px] bg-white px-3.5 shadow-[inset_0_0_0_1px_#e0e0e0,0_1px_2px_#0a0a0a0a] outline-none" />
      ) : (
        <>
          <button type="button" className="mt-7 flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-medium shadow-[inset_0_0_0_1px_#e5e5e5,0_1px_3px_#0a0a0a0d] transition-colors hover:bg-[#f3f3f3]" onClick={() => onContinue?.()}>
            <GoogleMark /> Continue with Google
          </button>
          <div className="my-5 flex items-center gap-3 text-xs text-[#a3a3a3] before:h-px before:flex-1 before:bg-[#ebebeb] after:h-px after:flex-1 after:bg-[#ebebeb]">or</div>
          <label className="mb-1.5 block text-[13px] font-medium">Email
            <span className="mt-1.5 flex h-11 items-center gap-2.5 rounded-[10px] bg-white px-3.5 shadow-[inset_0_0_0_1px_#e0e0e0,0_1px_2px_#0a0a0a0a]">
              <svg viewBox="0 0 24 24" className="size-4 text-[#8a8a8a]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6 8-6" /></svg>
              <input aria-label="Email address" type="email" placeholder="you@company.com" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#a3a3a3]" />
            </span>
          </label>
          {signup ? (
            <label className="mt-4 mb-1.5 block text-[13px] font-medium">Password
              <span className="mt-1.5 flex h-11 items-center gap-2.5 rounded-[10px] bg-white px-3.5 shadow-[inset_0_0_0_1px_#e0e0e0,0_1px_2px_#0a0a0a0a]">
                <svg viewBox="0 0 24 24" className="size-4 text-[#8a8a8a]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>
                <input aria-label="Password" type="password" placeholder="Password" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#a3a3a3]" />
              </span>
            </label>
          ) : null}
        </>
      )}
      <button type="submit" className="mt-1.5 h-[46px] w-full rounded-full bg-[#0a0a0a] text-[15px] font-medium text-white transition-colors hover:bg-[#2a2a2a]">{verify ? "Verify and continue" : "Continue"}</button>
      <button type="button" className="mt-5 w-full text-center text-[13px] text-[#737373]" onClick={() => onAlternate?.()}>
        {signup ? <>Already have an account? <span className="font-medium text-[#0a0a0a] underline decoration-[#d4d4d4] underline-offset-[3px] transition-colors hover:text-[#404040] hover:decoration-[#404040]">Sign in</span></> : verify ? "Use a different email" : <>Don&apos;t have an account? <span className="font-medium text-[#0a0a0a] underline decoration-[#d4d4d4] underline-offset-[3px] transition-colors hover:text-[#404040] hover:decoration-[#404040]">Sign up</span></>}
      </button>
    </form>
  );
}
