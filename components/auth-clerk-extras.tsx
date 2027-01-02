"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LinkButton } from "@wideset/react";

/**
 * What Figma 01 and 03 show around Clerk's own form and Clerk cannot draw:
 * the terms line between the password and "Create account", and
 * "Wrong address? Use a different email" under the verify button.
 * Clerk owns its DOM, so the terms line is laid over a gap opened above the button, sized to the line.
 */
export function AuthClerkExtras() {
  const anchor = useRef<HTMLSpanElement>(null);
  const terms = useRef<HTMLParagraphElement | null>(null);
  const observeTerms = useRef<(line: HTMLElement) => void>(() => {});
  const [termsTop, setTermsTop] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    const frame = anchor.current?.closest(".auth-clerk");
    if (!frame) return;
    const measure = () => {
      const button = frame.querySelector<HTMLElement>(".cl-signUp-start .cl-formButtonPrimary");
      if (button) {
        // 24px under the password, the line, 24px to the button. The line wraps where Saans is not installed, so its height is measured.
        const lineHeight = terms.current?.offsetHeight || 18;
        const gap = parseFloat(getComputedStyle(frame).getPropertyValue("--spacing-ws-12")) * 16 || 24;
        const formGap = parseFloat(getComputedStyle(button.closest(".cl-form") ?? frame).rowGap) || 16;
        button.style.setProperty("margin-top", `${gap * 2 + lineHeight - formGap}px`, "important");
        const top = button.getBoundingClientRect().top - frame.getBoundingClientRect().top;
        setTermsTop(top - gap - lineHeight);
      } else setTermsTop(null);
      setVerifying(Boolean(frame.querySelector(".cl-signUp-emailCode")));
    };
    measure();
    const mutations = new MutationObserver(measure);
    mutations.observe(frame, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    const sizes = new ResizeObserver(measure);
    sizes.observe(frame);
    observeTerms.current = (line) => sizes.observe(line);
    return () => {
      mutations.disconnect();
      sizes.disconnect();
    };
  }, []);

  const changeEmail = () => {
    const edit = anchor.current?.closest(".auth-clerk")?.querySelector<HTMLButtonElement>(".cl-identityPreviewEditButton");
    if (edit) edit.click();
    else window.location.assign("/sign-up");
  };

  return (
    <>
      <span ref={anchor} hidden />
      {termsTop !== null ? (
        <p ref={(line) => { terms.current = line; if (line) observeTerms.current(line); }} className="auth-terms" style={{ top: termsTop }}>
          By creating an account, you accept our <Link href="/terms" target="_blank">Terms</Link> and <Link href="/terms" target="_blank">Privacy Policy</Link>.
        </p>
      ) : null}
      {verifying ? (
        <p className="typography-body-md mt-ws-11 flex items-center justify-center gap-ws-3 text-ws-static-subtle">
          Wrong address?
          <LinkButton asChild underlined className="text-ws-static-strong"><button type="button" onClick={changeEmail}>Use a different email</button></LinkButton>
        </p>
      ) : null}
    </>
  );
}
