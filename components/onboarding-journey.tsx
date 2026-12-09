"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingKit } from "@/components/onboarding-kit";
import type { CollageAd } from "@/components/auth-collage";
import type { BrandKit } from "@/lib/generate/types";

export function readOnboardingStatus(): "skipped" | "finished" | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem("brandkin.onboarding.status");
  return value === "skipped" || value === "finished" ? value : null;
}

export function OnboardingJourney({ preview, collage = [] }: { preview: boolean; collage?: CollageAd[] }) {
  const router = useRouter();
  const [savedKit, setSavedKit] = useState<BrandKit | null>(null);
  const [kitReady, setKitReady] = useState(!preview);

  useEffect(() => {
    let local: BrandKit | null = null;
    try {
      const parsed = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
      if (parsed?.name) local = parsed;
    } catch {
      local = null;
    }
    if (local) setSavedKit(local);
    if (!preview) {
      setKitReady(true);
      return;
    }
    let cancelled = false;
    void fetch("/api/generate/kit").then(async (response) => {
      if (cancelled) return;
      if (response.ok) {
        const payload = await response.json() as { kit?: BrandKit | null };
        if (payload.kit?.name) setSavedKit(payload.kit);
      }
      setKitReady(true);
    }).catch(() => {
      if (!cancelled) setKitReady(true);
    });
    return () => { cancelled = true; };
  }, [preview]);

  return (
    <OnboardingKit
      open
      preview={preview}
      savedKit={savedKit}
      kitReady={kitReady}
      collage={collage}
      onClose={() => {
        if (!preview && !savedKit) localStorage.setItem("brandkin.onboarding.status", "skipped");
        router.push("/");
      }}
      onSaved={() => {
        if (!preview) localStorage.setItem("brandkin.onboarding.status", "finished");
        router.push("/");
      }}
    />
  );
}
