"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { brandSaved, brandSkipped, loadStudio, moreLike } from "@/lib/ask/runs";
import { hydrateStudio, setEditing, setOnboarding, useEditingId, useOnboardingOpen } from "@/lib/generate/canvas-store";
import { storedKit } from "@/lib/generate/stored-kit";

const VariantEditor = dynamic(() => import("@/components/variant-editor").then((module) => module.VariantEditor), { ssr: false });
const OnboardingKit = dynamic(() => import("@/components/onboarding-kit").then((module) => module.OnboardingKit), { ssr: false });

/** What making ads needs on every page: the ad's detail, and the brand setup when a run has no brand to work with. */
export function StudioHost() {
  const editing = useEditingId();
  const onboarding = useOnboardingOpen();
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    hydrateStudio();
    void loadStudio();
  }, []);
  useEffect(() => { if (onboarding) setAsked(true); }, [onboarding]);
  return (
    <>
      {asked ? (
        <OnboardingKit
          open={onboarding}
          savedKit={storedKit()}
          onClose={() => {
            if (!storedKit()) localStorage.setItem("brandkin.onboarding.status", "skipped");
            brandSkipped();
            setOnboarding(false);
          }}
          onSaved={() => {
            setOnboarding(false);
            brandSaved();
          }}
        />
      ) : null}
      {editing ? <VariantEditor id={editing} onMore={(variant) => { setEditing(null); moreLike(variant); }} /> : null}
    </>
  );
}
