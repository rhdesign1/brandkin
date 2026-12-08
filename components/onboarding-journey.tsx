"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingKit } from "@/components/onboarding-kit";
import type { BrandKit } from "@/lib/generate/types";

export function readOnboardingStatus(): "skipped" | "finished" | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem("brandkin.onboarding.status");
  return value === "skipped" || value === "finished" ? value : null;
}

export function OnboardingJourney({ preview }: { preview: boolean }) {
  const router = useRouter();
  const [savedKit, setSavedKit] = useState<BrandKit | null>(null);

  useEffect(() => {
    if (preview) return;
    try {
      const parsed = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
      if (parsed?.name) setSavedKit(parsed);
    } catch {
      setSavedKit(null);
    }
  }, [preview]);

  return (
    <OnboardingKit
      open
      preview={preview}
      savedKit={preview ? null : savedKit}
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
