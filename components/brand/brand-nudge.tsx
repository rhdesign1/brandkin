"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight01Icon, DashedLineCircleIcon, FingerPrintIcon } from "@hugeicons/core-free-icons";
import { ProgressBar } from "@wideset/react";
import { Hi } from "@/components/hugeicon";
import { brandStrength, type BrandStrength } from "@/lib/brand-strength";
import { onKitChange, storedKitSnapshot } from "@/lib/generate/stored-kit";
import type { BrandKit } from "@/lib/generate/types";

/** How full the brand is. Undefined until the browser has been read, null when there is no brand yet. */
export function useBrandStrength(live?: BrandKit | null): BrandStrength | null | undefined {
  const saved = useSyncExternalStore<BrandKit | null | undefined>(onKitChange, storedKitSnapshot, () => undefined);
  const kit = live ?? saved;
  return kit ? brandStrength(kit) : kit;
}

/** In place of the Brand link while something is missing: how far the brand is, and the one step that helps ads most. */
export function BrandNudge({ strength, active }: { strength: BrandStrength; active: boolean }) {
  const { score, items, missing, done } = strength;
  const next = missing[0];
  return (
    <section className="side-nudge" aria-label="Brand strength">
      <Link href="/brand" className="side-nudge-head" aria-current={active ? "page" : undefined}>
        <Hi icon={FingerPrintIcon} size={16} />
        <span className="min-w-0 flex-1 truncate">Brand strength</span>
        <span className="side-nudge-score">{score}%</span>
      </Link>
      <div className="side-nudge-card">
        <ProgressBar value={score} aria-label="Brand strength" aria-valuetext={`${score} percent, ${done} of ${items.length} filled in`}><ProgressBar.Track /></ProgressBar>
        <p>The more Adkin knows, the better your ads.</p>
        <Link href={`/brand?add=${next.id}`} className="side-nudge-row side-nudge-next">
          <Hi icon={DashedLineCircleIcon} size={16} />
          <span className="min-w-0 flex-1">
            <span className="side-nudge-ask">{next.ask}</span>
            <span className="side-nudge-gain">{next.gain}</span>
          </span>
          <Hi icon={ArrowRight01Icon} size={14} />
        </Link>
      </div>
    </section>
  );
}
