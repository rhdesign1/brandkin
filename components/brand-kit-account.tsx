"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AccountProfile } from "@/components/account-menu";
import { BrandView } from "@/components/brand/brand-view";
import type { BrandTab } from "@/lib/brand-strength";
import { keepKit, storedKit } from "@/lib/generate/stored-kit";
import { coerceBrandKit, type BrandKit } from "@/lib/generate/types";

/** A browser that has no copy of the brand yet gets one, so the sidebar and the composer know it too. */
function keepCopy(kit: BrandKit) {
  try {
    keepKit(kit);
  } catch {
    // Full storage: the server copy still works.
  }
}

/** The saved brand, from the server or this browser. People with none go to first-time onboarding. */
export function BrandKitAccount({
  stored,
  clerk,
  admin,
  tab,
  profile,
}: {
  stored: BrandKit | null;
  clerk: boolean;
  admin: boolean;
  tab: BrandTab;
  profile?: AccountProfile | null;
}) {
  const router = useRouter();
  const [kit, setKit] = useState<BrandKit | null>(stored);
  const [ready, setReady] = useState(Boolean(stored));

  useEffect(() => {
    const local = storedKit();
    if (stored && !local) keepCopy(stored);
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
          keepCopy(next);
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
  return <BrandView initial={kit} initialTab={tab} clerk={clerk} admin={admin} profile={profile} />;
}
