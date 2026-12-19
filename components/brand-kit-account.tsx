"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AccountProfile } from "@/components/account-menu";
import { OnboardingKit } from "@/components/onboarding-kit";
import { coerceBrandKit, type BrandKit } from "@/lib/generate/types";

function readLocalKit(): BrandKit | null {
  try {
    return coerceBrandKit(JSON.parse(localStorage.getItem("brandkin.kit") || "null"));
  } catch {
    return null;
  }
}

/** Saved kit summary and edits. People with no kit go to first-time onboarding. */
export function BrandKitAccount({
  stored,
  clerk,
  admin,
  profile,
}: {
  stored: BrandKit | null;
  clerk: boolean;
  admin: boolean;
  profile?: AccountProfile | null;
}) {
  const router = useRouter();
  const [kit, setKit] = useState<BrandKit | null>(stored);
  const [ready, setReady] = useState(Boolean(stored));

  useEffect(() => {
    const local = readLocalKit();
    if (local) setKit((current) => current ?? local);
    if (stored || local) {
      setReady(true);
      return;
    }
    let cancelled = false;
    void fetch("/api/generate/kit").then(async (response) => {
      if (cancelled) return;
      if (response.ok) {
        const payload = await response.json() as { kit?: BrandKit | null };
        const next = coerceBrandKit(payload.kit);
        if (next) {
          setKit(next);
          setReady(true);
          return;
        }
      }
      router.replace("/onboarding");
    }).catch(() => {
      if (!cancelled) router.replace("/onboarding");
    });
    return () => { cancelled = true; };
  }, [router, stored]);

  if (!ready || !kit) return null;
  return (
    <OnboardingKit
      open
      surface="account"
      savedKit={kit}
      clerk={clerk}
      admin={admin}
      profile={profile}
      onClose={() => router.push("/")}
      onSaved={() => router.push("/")}
    />
  );
}
