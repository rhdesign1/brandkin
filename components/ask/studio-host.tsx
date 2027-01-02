"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { brandSaved, brandSkipped, loadStudio, moreLike } from "@/lib/ask/runs";
import { SETUP } from "@/lib/setup-choice";
import { hydrateStudio, setEditing, setOnboarding, useEditingId, useOnboardingOpen } from "@/lib/generate/canvas-store";
import { storedKit } from "@/lib/generate/stored-kit";

const VariantEditor = dynamic(() => import("@/components/variant-editor").then((module) => module.VariantEditor), { ssr: false });
const CampaignSet = dynamic(() => import("@/components/campaign-set").then((module) => module.CampaignSet), { ssr: false });
const OnboardingKit = dynamic(() => import("@/components/onboarding-kit").then((module) => module.OnboardingKit), { ssr: false });

/** What making ads needs on every page: the ad's detail, and the brand setup when a run has no brand to work with. */
export function StudioHost() {
  const editing = useEditingId();
  const onboarding = useOnboardingOpen();
  const [asked, setAsked] = useState(false);
  /** The ad a campaign set is being made from. Its detail closes meanwhile and comes back when the set is left. */
  const [campaign, setCampaign] = useState<string | null>(null);
  useEffect(() => {
    hydrateStudio();
    void loadStudio();
  }, []);
  const router = useRouter();
  const classic = SETUP === "classic";
  useEffect(() => {
    if (!onboarding) return;
    if (classic) return setAsked(true);
    // The setup in use is a page of its own. The set that waits for the brand stays in the chat and starts when the brand is saved there.
    setOnboarding(false);
    router.push("/onboarding");
  }, [onboarding, classic, router]);
  return (
    <>
      {classic && asked ? (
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
      {editing ? <VariantEditor id={editing} onMore={(variant) => { setEditing(null); moreLike(variant); }} onCampaign={(id) => { setEditing(null); setCampaign(id); }} /> : null}
      {campaign ? <CampaignSet key={campaign} id={campaign} onClose={(added) => { setCampaign(null); if (!added) setEditing(campaign); }} /> : null}
    </>
  );
}
