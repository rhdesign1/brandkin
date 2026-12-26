"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Checkbox, CheckboxGroup, FormField, Modal } from "@wideset/react";
import { AdPreview } from "@/components/ad-preview";
import { campaignAds, campaignLayouts, finishedAds, headlinesOf, MOST_ADS } from "@/lib/generate/campaign";
import { addAds, currentSession, updateVariant, variantById } from "@/lib/generate/canvas-store";
import { saveAds, saveEdit } from "@/lib/generate/kept-ads";
import { AD_FORMATS } from "@/lib/generate/types";
import { FAMILIES } from "@/lib/render/families";

const count = (many: number, one: string) => `${many} ${one}${many === 1 ? "" : "s"}`;

/** One finished ad turned into a set: its other headlines, in other layouts and sizes. Nothing new is written or drawn by a model. */
export function CampaignSet({ id, onClose }: { id: string; onClose: (added: boolean) => void }) {
  const router = useRouter();
  const [source] = useState(() => variantById(id));
  const lines = useMemo(() => (source ? headlinesOf(source) : []), [source]);
  const layouts = useMemo(() => (source ? campaignLayouts(source) : []), [source]);
  const [headlines, setHeadlines] = useState(lines);
  const [families, setFamilies] = useState(() => layouts.slice(0, 3));
  const [sizes, setSizes] = useState(() => (source?.formats ?? (source ? [source.format] : [])).map((size) => size.id));
  /** Pictures whose text does not fit even at its smallest, by ad and size. */
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [skipped, setSkipped] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const ads = useMemo(() => (source ? campaignAds(source, { headlines, layouts: families }) : []), [source, headlines, families]);
  if (!source) return null;

  const formats = AD_FORMATS.filter((size) => sizes.includes(size.id));
  const tooMany = ads.length > MOST_ADS;
  const shown = ads.slice(0, MOST_ADS).map((ad) => ({ ad, formats: formats.filter((size) => !over[`${ad.key}|${size.id}`]) }));
  const chosen = shown.filter(({ ad }) => !skipped.includes(ad.key));
  const fresh = finishedAds(chosen, "x").length;
  const ownSizes = chosen.find(({ ad }) => ad.own)?.formats ?? [];
  const known = new Set((source.formats ?? [source.format]).map((size) => size.id));
  const moreSizes = ownSizes.filter((size) => !known.has(size.id));
  const left = shown.reduce((sum, item) => sum + formats.length - item.formats.length, 0);
  const toggle = <T extends string>(set: (update: (was: T[]) => T[]) => void, order: readonly T[], value: T) => (on: boolean | "indeterminate") => set((was) => order.filter((item) => (item === value ? on === true : was.includes(item))));

  async function add() {
    if (!source || adding) return;
    setAdding(true);
    const made = finishedAds(chosen, Date.now().toString(36));
    const logged = made.length ? await saveAds(source.generationId, made) : [];
    addAds(id, made.map((variant, index) => ({ ...variant, logId: logged[index] ?? undefined })));
    if (moreSizes.length) {
      const all = [...(source.formats ?? [source.format]), ...moreSizes];
      updateVariant(id, { formats: all });
      const now = variantById(id);
      if (now) saveEdit(now);
    }
    const set = currentSession();
    onClose(true);
    if (set && window.location.pathname !== "/generated") router.push(`/generated?s=${set}`);
  }

  return (
    <Modal open onOpenChange={(open) => { if (!open && !adding) onClose(false); }}>
      <Modal.Content className="flex h-[760px] max-h-[calc(100dvh-4rem)] w-[1080px] max-w-[calc(100vw-2rem)] flex-col">
        <Modal.Header>
          <Modal.Title>Make a campaign set</Modal.Title>
          <Modal.Description>The same ad with its other headlines, layouts and sizes. This does not use a run.</Modal.Description>
        </Modal.Header>
        <Modal.Body className="grid min-h-0 flex-1 gap-ws-14 overflow-y-auto md:grid-cols-[260px_1fr] md:overflow-hidden">
          <div className="flex flex-col gap-ws-12 md:overflow-y-auto">
            <FormField label="Headlines" id="campaign-lines" WrapperComponent="fieldset">
              <CheckboxGroup aria-labelledby="campaign-lines">
                {lines.map((line) => <Checkbox key={line} size="sm" label={line} checked={headlines.includes(line)} onCheckedChange={toggle(setHeadlines, lines, line)} />)}
              </CheckboxGroup>
            </FormField>
            <FormField label="Layouts" id="campaign-layouts" WrapperComponent="fieldset">
              <CheckboxGroup aria-labelledby="campaign-layouts">
                {layouts.map((layout) => <Checkbox key={layout} size="sm" label={FAMILIES[layout].label} checked={families.includes(layout)} onCheckedChange={toggle(setFamilies, layouts, layout)} />)}
              </CheckboxGroup>
            </FormField>
            <FormField label="Sizes" id="campaign-sizes" WrapperComponent="fieldset">
              <CheckboxGroup aria-labelledby="campaign-sizes">
                {AD_FORMATS.map((size) => <Checkbox key={size.id} size="sm" label={`${size.platform} ${size.label}`} checked={sizes.includes(size.id)} onCheckedChange={toggle(setSizes, AD_FORMATS.map((item) => item.id), size.id)} />)}
              </CheckboxGroup>
            </FormField>
          </div>
          <div className="min-w-0 md:overflow-y-auto">
            {ads.length && formats.length ? (
              <ul className="relative grid grid-cols-2 items-start gap-ws-9 lg:grid-cols-3">
                {shown.map(({ ad, formats: fits }) => {
                  const first = fits[0] ?? formats[0];
                  return (
                    // One whose text fits nowhere stays measured, so it comes back once the brand's font is in.
                    <li key={ad.key} className={fits.length ? "flex min-w-0 flex-col gap-ws-5" : "sr-only"} aria-hidden={fits.length ? undefined : true}>
                      <span className={`relative block overflow-hidden rounded-ws-container-sm border border-ws-static-subtle ${skipped.includes(ad.key) ? "opacity-40" : ""}`} style={{ aspectRatio: `${first.width} / ${first.height}` }}>
                        <AdPreview variant={ad.variant} size={first} onFit={(yes) => fitted(`${ad.key}|${first.id}`, yes)} />
                      </span>
                      {formats.length > 1 ? (
                        <span className="flex flex-wrap items-end gap-ws-4" aria-hidden>
                          {formats.filter((size) => size.id !== first.id).map((size) => (
                            <span key={size.id} className={over[`${ad.key}|${size.id}`] ? "sr-only" : "relative shrink-0 overflow-hidden rounded-ws-control-sm border border-ws-static-subtle"} style={over[`${ad.key}|${size.id}`] ? undefined : { height: 48, aspectRatio: `${size.width} / ${size.height}` }}>
                              <AdPreview variant={ad.variant} size={size} onFit={(yes) => fitted(`${ad.key}|${size.id}`, yes)} />
                            </span>
                          ))}
                        </span>
                      ) : null}
                      {ad.own
                        ? <p className="typography-body-sm text-ws-static-subtle">{FAMILIES[ad.layout].label}, this ad</p>
                        : <Checkbox size="sm" tabIndex={fits.length ? undefined : -1} label={FAMILIES[ad.layout].label} aria-label={`${FAMILIES[ad.layout].label}: ${ad.headline}`} checked={!skipped.includes(ad.key)} onCheckedChange={(on) => setSkipped((was) => (on === true ? was.filter((key) => key !== ad.key) : [...was, ad.key]))} />}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="typography-body-md text-ws-static-subtle">Choose at least one headline, one layout and one size.</p>}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <p role="status" className="typography-body-sm mr-auto max-w-[420px] text-ws-static-subtle">
            {tooMany ? `Only the first ${MOST_ADS} ads are shown. Leave out a headline or a layout to choose others.` : left ? `${count(left, "picture")} left out, because the text does not fit.` : ""}
          </p>
          <Button type="button" size="sm" preset="border" variant="secondary" disabled={adding} onClick={() => onClose(false)}>Back to the ad</Button>
          <Button type="button" size="sm" disabled={adding || (!fresh && !moreSizes.length)} onClick={() => void add()}>
            {adding ? "Adding" : fresh ? `Add ${count(fresh, "ad")}` : moreSizes.length ? `Add ${count(moreSizes.length, "size")}` : "Add ads"}
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  );

  function fitted(key: string, fits: boolean) {
    setOver((was) => (Boolean(was[key]) === !fits ? was : { ...was, [key]: !fits }));
  }
}
