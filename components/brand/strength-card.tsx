"use client";

import { LinkButton, ProgressBar } from "@wideset/react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Hi } from "@/components/hugeicon";
import { brandStrength, shareOf, type BrandTab, type StrengthItem } from "@/lib/brand-strength";
import type { BrandKit } from "@/lib/generate/types";

const SHOWN_ON_PHONE = 3;

/** How filled in the brand is, what is missing in each tab and how much each thing adds. */
export function StrengthCard({ kit, tabs, onOpen }: { kit: BrandKit; tabs: { id: BrandTab; label: string }[]; onOpen: (item: StrengthItem) => void }) {
  const { score, items, missing, done } = brandStrength(kit);
  const row = (item: StrengthItem) => (
    <li key={item.id} className="flex min-h-[28px] items-center justify-between gap-ws-7 text-[14px] leading-[20px] text-ws-hint">
      {item.done ? (
        <>
          <span>{item.label}</span>
          <Hi icon={Tick02Icon} size={16} className="shrink-0" />
          <span className="sr-only">Filled in</span>
        </>
      ) : (
        <>
          <LinkButton asChild variant="secondary" size="sm" className="strength-link"><button type="button" onClick={() => onOpen(item)}>{item.label}</button></LinkButton>
          <span className="text-[12px] leading-[16px] font-medium tabular-nums text-[var(--ws-faint)]">{`+${shareOf(item, items)}%`}</span>
        </>
      )}
    </li>
  );
  return (
    <div className="strength soft-box p-ws-9">
      <ProgressBar value={score} aria-valuetext={`${score} percent, ${done} of ${items.length} filled in`}>
        <ProgressBar.Header>
          <ProgressBar.Label>Brand strength</ProgressBar.Label>
          <ProgressBar.Value />
        </ProgressBar.Header>
        <ProgressBar.Track />
        <ProgressBar.Description>{missing.length ? `${missing.length} missing. The more Adkin knows, the better the ads.` : "All filled in. Your ads have everything to work with."}</ProgressBar.Description>
      </ProgressBar>
      {/* Where the page is too narrow for two columns the card sits above the tables, so it keeps to the few steps that help most. */}
      {missing.length ? <ul className="strength-short mt-ws-8 border-t border-ws-line pt-ws-5">{missing.slice(0, SHOWN_ON_PHONE).map(row)}</ul> : null}
      <div className="strength-full">
        {tabs.map((tab) => {
          const list = items.filter((item) => item.tab === tab.id).sort((a, b) => Number(a.done) - Number(b.done) || b.weight - a.weight);
          if (!list.length) return null;
          return (
            <div key={tab.id} className="mt-ws-8 border-t border-ws-line pt-ws-8">
              {list.length > 1 ? <p className="mb-ws-3 text-[13px] leading-[18px] text-ws-hint" id={`strength-${tab.id}`}>{tab.label}</p> : null}
              <ul aria-label={tab.label}>{list.map(row)}</ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
