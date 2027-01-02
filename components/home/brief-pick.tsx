"use client";

import { useMemo, useState } from "react";
import { Button, Checkbox, CheckboxGroup, FormField, Select } from "@wideset/react";
import type { Brief, BriefAd } from "@/lib/brief/parse";

/** Ads made in one go. The same as a set made any other way. */
export const BRIEF_ADS = 4;

const count = (many: number, one: string) => `${many} ${one}${many === 1 ? "" : "s"}`;

/**
 * The ads a brief asks for, to choose from: one audience at a time, up to four ads. The first four are chosen already,
 * so one click makes a set.
 */
export function BriefPick({ name, brief, busy, onMake }: { name: string; brief: Brief; busy: boolean; onMake: (rows: BriefAd[]) => void }) {
  const groups = brief.personas.length > 1 ? brief.personas : [];
  const [persona, setPersona] = useState(groups[0] ?? "");
  const ads = useMemo(() => (groups.length ? brief.ads.filter((ad) => ad.persona === persona) : brief.ads), [brief, groups.length, persona]);
  const [picked, setPicked] = useState<string[]>(() => ads.slice(0, BRIEF_ADS).map((ad) => ad.id));
  const chosen = ads.filter((ad) => picked.includes(ad.id));
  const full = chosen.length >= BRIEF_ADS;

  function show(next: string) {
    setPersona(next);
    setPicked(brief.ads.filter((ad) => ad.persona === next).slice(0, BRIEF_ADS).map((ad) => ad.id));
  }

  return (
    <div className="space-y-ws-7">
      <p className="typography-body-md text-ws-static-base">
        Choose up to {BRIEF_ADS} ads{name ? ` from ${name}` : ""} to make now. Each one is set with the brief&apos;s own words.
      </p>
      {groups.length ? (
        <FormField label="Audience" htmlFor="brief-audience">
          <Select id="brief-audience" size="sm" className="w-full" value={persona} options={groups.map((item) => ({ value: item, label: item }))} onValueChange={(value) => show(String(value))} />
        </FormField>
      ) : null}
      <FormField label="Ads" id="brief-ads-label" WrapperComponent="fieldset">
        {/* The box keeps its size beside a long line of the brief. */}
        <CheckboxGroup aria-labelledby="brief-ads-label" className="flex w-full flex-col items-stretch gap-ws-4 [&_[role=checkbox]]:shrink-0">
          {ads.map((ad) => {
            const on = picked.includes(ad.id);
            return (
              <Checkbox key={ad.id} size="sm" checked={on} disabled={busy || (!on && full)} onCheckedChange={() => setPicked((current) => (on ? current.filter((id) => id !== ad.id) : [...current, ad.id]))}>
                <Checkbox.Label className="flex min-w-0 flex-col">
                  <span className="text-ws-static-strong">{ad.kind || "Ad"}</span>
                  <span className="line-clamp-2 text-ws-static-subtle">{ad.onImage || ad.headline}</span>
                </Checkbox.Label>
              </Checkbox>
            );
          })}
        </CheckboxGroup>
      </FormField>
      <Button type="button" size="sm" preset="filled" variant="primary" disabled={busy || !chosen.length} onClick={() => onMake(chosen)}>
        {chosen.length ? `Make ${count(chosen.length, "ad")}` : "Choose an ad"}
      </Button>
    </div>
  );
}
