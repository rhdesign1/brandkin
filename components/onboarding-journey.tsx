"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingKit } from "@/components/onboarding-kit";
import { coerceBrandKit, type BrandKit } from "@/lib/generate/types";

export function readOnboardingStatus(): "skipped" | "finished" | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem("brandkin.onboarding.status");
  return value === "skipped" || value === "finished" ? value : null;
}

export function OnboardingJourney({ preview, clerk = false, admin = false }: { preview: boolean; clerk?: boolean; admin?: boolean }) {
  const router = useRouter();
  const [savedKit, setSavedKit] = useState<BrandKit | null>(null);
  const [kitReady, setKitReady] = useState(!preview);

  useEffect(() => {
    let local: BrandKit | null = null;
    try {
      local = coerceBrandKit(JSON.parse(localStorage.getItem("brandkin.kit") || "null"));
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
        const kit = coerceBrandKit(payload.kit);
        if (kit) setSavedKit(kit);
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
      clerk={clerk}
      admin={admin}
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
