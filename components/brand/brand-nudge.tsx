"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { DashedLineCircleIcon, FingerPrintIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Button, ProgressBar } from "@wideset/react";
import { Hi } from "@/components/hugeicon";
import { brandStrength, type BrandStrength, type StrengthItem } from "@/lib/brand-strength";
import { onKitChange, storedKitSnapshot } from "@/lib/generate/stored-kit";
import type { BrandKit } from "@/lib/generate/types";

/** How full the brand is. Undefined until the browser has been read, null when there is no brand yet. */
export function useBrandStrength(live?: BrandKit | null): BrandStrength | null | undefined {
  const saved = useSyncExternalStore<BrandKit | null | undefined>(onKitChange, storedKitSnapshot, () => undefined);
  const kit = live ?? saved;
  return kit ? brandStrength(kit) : kit;
}

/** The step before the next one: something already filled in, from the same tab where there is one. */
function lastDone(items: StrengthItem[], next: StrengthItem): StrengthItem | undefined {
  const done = items.filter((item) => item.done).sort((a, b) => a.weight - b.weight);
  return done.filter((item) => item.tab === next.tab).pop() ?? done.pop();
}

/** In place of the Brand link while something is missing: how far the brand is, what is done and the one step that helps ads most. */
export function BrandNudge({ strength, active }: { strength: BrandStrength; active: boolean }) {
  const { score, items, missing, done } = strength;
  const [next, after] = missing;
  const before = lastDone(items, next);
  return (
    <section className="side-nudge" aria-label="Brand strength">
      <Link href="/brand" className="side-nudge-head" aria-current={active ? "page" : undefined}>
        <Hi icon={FingerPrintIcon} size={16} />
        <span className="min-w-0 flex-1 truncate">Brand strength</span>
        <ProgressBar value={score} aria-label="Brand strength" aria-valuetext={`${score} percent, ${done} of ${items.length} filled in`} className="side-nudge-bar"><ProgressBar.Track /></ProgressBar>
      </Link>
      <div className="side-nudge-card">
        <ul>
          {before ? (
            <li className="side-nudge-row" data-done>
              <span className="side-nudge-tick"><Hi icon={Tick02Icon} size={10} /></span>
              <span className="min-w-0 truncate"><span className="sr-only">Done: </span>{before.label}</span>
            </li>
          ) : null}
          {(before || !after ? [next] : [next, after]).map((item) => (
            <li key={item.id} className="side-nudge-row">
              <Hi icon={DashedLineCircleIcon} size={16} />
              <span className="min-w-0 truncate">{item.label}</span>
            </li>
          ))}
        </ul>
        <Button asChild size="xs" preset="border" variant="secondary" className="w-full">
          <Link href={`/brand?add=${next.id}`}>{next.ask}</Link>
        </Button>
      </div>
    </section>
  );
}
