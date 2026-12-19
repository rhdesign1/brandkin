"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LinkButton } from "@wideset/react";

/**
 * What Figma 01 and 03 show around Clerk's own form and Clerk cannot draw:
 * the terms line between the password and "Create account", and
 * "Wrong address? Use a different email" under the verify button.
 * Clerk owns its DOM, so the terms line is laid over the 42px gap globals.css leaves above the button.
 */
export function AuthClerkExtras() {
  const anchor = useRef<HTMLSpanElement>(null);
  const [termsTop, setTermsTop] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    const frame = anchor.current?.closest(".auth-clerk");
    if (!frame) return;
    const measure = () => {
      const button = frame.querySelector<HTMLElement>(".cl-signUp-start .cl-formButtonPrimary");
      if (button) {
        const top = button.getBoundingClientRect().top - frame.getBoundingClientRect().top;
        setTermsTop(top - 42);
      } else setTermsTop(null);
      setVerifying(Boolean(frame.querySelector(".cl-signUp-emailCode")));
    };
    measure();
    const mutations = new MutationObserver(measure);
    mutations.observe(frame, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    const sizes = new ResizeObserver(measure);
    sizes.observe(frame);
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
        <p className="auth-terms" style={{ top: termsTop }}>
          By creating an account, you accept our <Link href="/terms" target="_blank">Terms</Link> and <Link href="/terms" target="_blank">Privacy Policy</Link>.
        </p>
      ) : null}
      {verifying ? (
        <p className="typography-body-md mt-[20px] flex items-center justify-center gap-ws-3 text-ws-static-subtle">
          Wrong address?
          <LinkButton asChild underlined className="text-ws-static-strong"><button type="button" onClick={changeEmail}>Use a different email</button></LinkButton>
        </p>
      ) : null}
    </>
  );
}
