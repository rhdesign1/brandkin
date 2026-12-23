"use client";

import { useState } from "react";
import { Button, Card, ProgressBar } from "@wideset/react";
import { brandStrength, type StrengthItem } from "@/lib/brand-strength";
import type { BrandKit } from "@/lib/generate/types";

const SHOWN = 3;

function level(score: number): string {
  if (score >= 100) return "Complete";
  if (score >= 75) return "Strong";
  if (score >= 45) return "Taking shape";
  return "Just started";
}

/** How filled in the brand is, and the next thing worth adding, with what the ads get from it. */
export function StrengthCard({ kit, onOpen }: { kit: BrandKit; onOpen: (item: StrengthItem) => void }) {
  const { score, items, missing, done } = brandStrength(kit);
  const [all, setAll] = useState(false);
  const shown = all ? missing : missing.slice(0, SHOWN);
  return (
    <Card>
      <Card.Content>
        <ProgressBar value={score} status={score >= 100 ? "success" : "default"} aria-valuetext={`${score} percent, ${done} of ${items.length} filled in`}>
          <ProgressBar.Header>
            <ProgressBar.Label>{`Brand strength: ${level(score).toLowerCase()}`}</ProgressBar.Label>
            <ProgressBar.Value />
          </ProgressBar.Header>
          <ProgressBar.Track />
          <ProgressBar.Description>{missing.length ? `${done} of ${items.length} filled in. The more Adkin knows, the better the ads.` : "All filled in. Your ads have everything to work with."}</ProgressBar.Description>
        </ProgressBar>
        {shown.length ? (
          <ul className="mt-ws-12 grid gap-ws-9">
            {shown.map((item, index) => (
              <li key={item.id} className="flex items-start gap-ws-7">
                <div className="min-w-0 flex-1">
                  <p className="typography-label-md">{item.label}</p>
                  <p className="typography-body-sm text-ws-static-subtle">{item.gain}</p>
                </div>
                <Button type="button" preset={index === 0 ? "border" : "ghost"} variant="secondary" size="sm" className="shrink-0" aria-label={`Add ${item.label.toLowerCase()}`} onClick={() => onOpen(item)}>Add</Button>
              </li>
            ))}
          </ul>
        ) : null}
        {missing.length > SHOWN ? (
          <Button type="button" preset="ghost" variant="secondary" size="sm" className="mt-ws-7 w-full" aria-expanded={all} onClick={() => setAll((value) => !value)}>
            {all ? "Show less" : `Show ${missing.length - SHOWN} more`}
          </Button>
        ) : null}
      </Card.Content>
    </Card>
  );
}
