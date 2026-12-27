"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { readOnboardingStatus } from "@/components/onboarding-journey";
import { keepKit } from "@/lib/generate/stored-kit";
import { readingSnapshot } from "@/lib/welcome/reading";
import type { BrandKit } from "@/lib/generate/types";

/** Send a signed-in person who has never finished or skipped onboarding to /onboarding. */
export function OnboardingGate() {
  const router = useRouter();
  useEffect(() => {
    if (readOnboardingStatus()) return;
    // Someone who finished the new setup before their site was read has no brand yet, and is not sent back for one.
    if (readingSnapshot().busy || readingSnapshot().left) return;
    let local = false;
    try {
      const parsed = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
      local = Boolean(parsed?.name);
    } catch {
      local = false;
    }
    if (local) {
      localStorage.setItem("brandkin.onboarding.status", "finished");
      return;
    }
    let cancelled = false;
    void fetch("/api/generate/kit").then(async (response) => {
      if (cancelled || !response.ok) {
        if (!cancelled && !response.ok) router.replace("/onboarding");
        return;
      }
      const payload = await response.json() as { kit?: BrandKit | null };
      if (cancelled) return;
      if (payload.kit?.name) {
        keepKit(payload.kit);
        localStorage.setItem("brandkin.onboarding.status", "finished");
        return;
      }
      router.replace("/onboarding");
    }).catch(() => {
      if (!cancelled) router.replace("/onboarding");
    });
    return () => { cancelled = true; };
  }, [router]);
  return null;
}
