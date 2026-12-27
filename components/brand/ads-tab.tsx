"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Button, IconButton, InlineAlert, LinkButton, Switch, Table } from "@wideset/react";
import { Delete02Icon, Search01Icon, Upload01Icon } from "@hugeicons/core-free-icons";
import { AdFiles } from "@/components/brand/ad-files";
import { AddPopup } from "@/components/brand/add-popup";
import { BrandCard, Hint, SoftTable } from "@/components/brand/parts";
import { hi } from "@/components/hugeicon";
import { hostOf } from "@/components/onboarding-bento";
import { assetUrl, uploadOne } from "@/components/onboarding-business";
import { houseSummary } from "@/lib/generate/house";
import { MAX_BRAND_FILES, type BrandKit, type HouseStyle } from "@/lib/generate/types";
import { platformLabel, radarImage, runLabel } from "@/lib/radar/display";
import type { OwnAds } from "@/lib/radar/own";
import type { RadarAd } from "@/lib/radar/types";

const RemoveIcon = hi(Delete02Icon);
const UploadIcon = hi(Upload01Icon);
const FindIcon = hi(Search01Icon);
/** How many found ads show before "Show all". */
const FOUND_SHOWN = 8;
const POLL_MS = 6000;

/**
 * The brand's own ads as the Meta Ad Library and LinkedIn show them. Read only when the person asks: each read is a
 * paid run on both sources, held to once a day. While one is on its way the state is asked for every few seconds.
 */
function useOwnAds() {
  const [own, setOwn] = useState<OwnAds | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/brand/own-ads").catch(() => null);
    if (!response?.ok) return;
    setOwn((await response.json().catch(() => null)) as OwnAds | null);
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (own?.state !== "reading") return;
    const timer = window.setTimeout(() => void load(), POLL_MS);
    return () => window.clearTimeout(timer);
  }, [own, load]);

  async function read() {
    setStarting(true);
    setError(null);
    try {
      const response = await fetch("/api/brand/own-ads", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as OwnAds & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Your ads could not be read just now. Try again later.");
      setOwn(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your ads could not be read just now. Try again later.");
    } finally {
      setStarting(false);
    }
  }

  return { own, reading: starting || own?.state === "reading", error: error ?? own?.error ?? null, read };
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

function FoundAd({ ad }: { ad: RadarAd }) {
  const picture = radarImage(ad, 480);
  const line = [platformLabel(ad.platform), runLabel(ad)].filter(Boolean).join(" · ");
  const body = (
    <>
      {picture
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={picture} alt={ad.headline || `${platformLabel(ad.platform)} ad`} loading="lazy" className="size-full object-cover" />
        : <span className="grid size-full place-items-center p-ws-7 text-center text-[13px] leading-[18px] text-ws-hint">{ad.headline || (ad.mediaType === "video" ? "Video ad" : "No picture")}</span>}
      <span className="found-ad-line">{line}</span>
    </>
  );
  return (
    <li className="relative aspect-square overflow-hidden rounded-ws-card bg-ws-soft">
      {ad.adLibraryUrl
        ? <a href={ad.adLibraryUrl} target="_blank" rel="noreferrer" className="block size-full" title={ad.headline ?? undefined}>{body}</a>
        : body}
    </li>
  );
}
const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm";
const MAX_FILES = 40;
const MAX_LINKS = 12;

/** Where a link leads, by a name people know. */
function sourceOf(link: string): string {
  const host = hostOf(link);
  if (/(^|\.)facebook\.com$/.test(host)) return /\/ads\/library/.test(link) ? "Meta Ad Library" : "Facebook";
  if (/(^|\.)linkedin\.com$/.test(host)) return /\/ad-library/.test(link) ? "LinkedIn Ad Library" : "LinkedIn";
  if (host === "drive.google.com") return "Google Drive";
  if (/(^|\.)figma\.com$/.test(host)) return "Figma";
  if (/(^|\.)dropbox\.com$/.test(host)) return "Dropbox";
  return host;
}

/** The ads the brand runs now: found on Meta and LinkedIn, uploaded, or linked by hand. Sets made in Adkin live under Generated. */
export function AdsTab({ kit, onUpdate, saved }: { kit: BrandKit; onUpdate: (update: (kit: BrandKit) => BrandKit) => void; /** Saves what is waiting; resolves once the server has it. */ saved: () => Promise<void> }) {
  const { assets, adLinks } = kit.business;
  const ads = assets.filter((asset) => asset.kind === "ad" && /^(image|video)\//.test(asset.mime));
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const { own, reading, error: readError, read } = useOwnAds();
  const [allFound, setAllFound] = useState(false);
  const found = own?.ads ?? [];
  const [house, setHouse] = useState<HouseStyle | null>(kit.house ?? null);
  const known = own !== null;
  // The look is read from the pictures among these; the server reads again only when they changed.
  const sources = [...found.map((ad) => ad.id), ...ads.filter((asset) => asset.mime.startsWith("image/")).map((asset) => asset.key)].join(",");

  useEffect(() => {
    if (!known || reading || uploading > 0) return;
    if (!sources) { setHouse(null); return; }
    let live = true;
    void (async () => {
      // The server reads the saved brand, so what was just uploaded has to be there first.
      await saved();
      const response = live ? await fetch("/api/brand/house-style", { method: "POST" }).catch(() => null) : null;
      if (!response?.ok) return;
      const payload = (await response.json().catch(() => null)) as { house?: HouseStyle | null } | null;
      if (live && payload) setHouse(payload.house ?? null);
    })();
    return () => { live = false; };
  }, [known, reading, uploading, sources, saved]);

  function patch(next: (business: BrandKit["business"]) => Partial<BrandKit["business"]>) {
    onUpdate((current) => ({ ...current, business: { ...current.business, ...next(current.business) } }));
  }

  async function addFiles(files: File[]) {
    setErrors([]);
    const usable = files.filter((file) => ACCEPT.split(",").includes(file.type));
    const free = Math.min(MAX_FILES - ads.length, MAX_BRAND_FILES - assets.length);
    const failed: string[] = [];
    if (usable.length < files.length) failed.push("Only images and videos fit here. Brand guidelines go under Voice.");
    if (usable.length > free) failed.push(`You can keep ${MAX_FILES} ads. Remove some to add more.`);
    const batch = usable.slice(0, Math.max(0, free));
    setUploading(batch.length);
    for (const file of batch) {
      try {
        const asset = await uploadOne(file, "ad");
        patch((business) => ({ assets: [...business.assets, asset] }));
      } catch (caught) {
        failed.push(`${file.name}: ${caught instanceof Error ? caught.message : "The upload failed."}`);
      }
      setUploading((count) => count - 1);
    }
    setErrors(failed);
  }

  function addLink(raw: string) {
    const value = /^https?:\/\//i.test(raw) ? raw.replace(/^http:/i, "https:") : `https://${raw}`;
    try {
      if (!new URL(value).hostname.includes(".")) throw new Error("no host");
    } catch {
      throw new Error("That doesn't look like a link.");
    }
    if (adLinks.length >= MAX_LINKS && !adLinks.includes(value)) throw new Error(`You can keep ${MAX_LINKS} links. Remove one to add another.`);
    if (!adLinks.includes(value)) patch((business) => ({ adLinks: [...business.adLinks, value] }));
  }

  const zone = {
    onDragOver: (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: (event: DragEvent<HTMLElement>) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(false);
      const files = Array.from(event.dataTransfer.files);
      if (files.length) void addFiles(files);
    },
  };

  return (
    <div>
      <BrandCard
        shown
        title="Ads you use now"
        detail={<span aria-live="polite">{uploading ? `Uploading ${uploading} ${uploading === 1 ? "file" : "files"}…` : reading ? "Looking for your ads on Meta and LinkedIn. This takes a minute or two." : "Found on Meta and LinkedIn, or uploaded by you."}</span>}
        action={(
          <>
            {own && (own.canRead || reading) ? (
              <Button type="button" size="sm" preset="border" variant="secondary" disabled={reading} onClick={() => void read()}>
                <Button.Icon icon={FindIcon} />
                {reading ? "Looking…" : own.state === "ready" ? "Read again" : "Find my ads"}
              </Button>
            ) : null}
            <Button type="button" size="sm" preset="border" variant="secondary" disabled={uploading > 0} onClick={() => input.current?.click()}>
              <Button.Icon icon={UploadIcon} />
              Upload
            </Button>
          </>
        )}
      >
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Upload ads" onChange={(event: ChangeEvent<HTMLInputElement>) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) void addFiles(files); }} />
        {errors.map((message) => <InlineAlert key={message} className="mb-ws-7" status="error" persistent message={message} />)}
        {readError ? <InlineAlert className="mb-ws-7" status="error" persistent message={readError} /> : null}
        {house ? (
          <div className="soft-box mb-ws-11 flex items-center gap-ws-9 px-ws-9 py-ws-7">
            <div className="min-w-0 flex-1">
              <p id="house-label" className="text-[14px] leading-[20px] font-medium text-ws-ink">New ads follow the look of these ads</p>
              <p className="text-[13px] leading-[18px] text-ws-hint">{houseSummary(house)}</p>
            </div>
            <Switch size="sm" aria-labelledby="house-label" checked={!kit.business.houseOff} onCheckedChange={(on) => patch(() => ({ houseOff: !on }))} />
          </div>
        ) : null}
        {found.length ? (
          <div className="mb-ws-11">
            <div className="mb-ws-5 flex items-center gap-ws-5 text-[13px] leading-[18px] text-ws-hint">
              <span className="min-w-0 flex-1">
                {`${found.length} found as ${own?.company ?? "your brand"}${own?.readAt ? `, read ${day(own.readAt)}` : ""}. Not yours? Add your page under Links and read again.`}
              </span>
              {found.length > FOUND_SHOWN ? <LinkButton asChild variant="secondary" size="sm" className="visual-all"><button type="button" aria-expanded={allFound} onClick={() => setAllFound(!allFound)}>{allFound ? "Show fewer" : "Show all"}</button></LinkButton> : null}
            </div>
            <ul className="grid grid-cols-2 gap-ws-7 sm:grid-cols-4">
              {(allFound ? found : found.slice(0, FOUND_SHOWN)).map((ad) => <FoundAd key={ad.id} ad={ad} />)}
            </ul>
          </div>
        ) : own?.state === "ready" && !reading ? (
          <p className="mb-ws-7 text-[13px] leading-[18px] text-ws-hint">{`No ads found as ${own.company ?? "your brand"} on Meta or LinkedIn. If you advertise under another page, add it under Links and read again.`}</p>
        ) : null}
        {found.length && ads.length ? <p className="mb-ws-5 text-[13px] leading-[18px] text-ws-hint">{`${ads.length} uploaded by you.`}</p> : null}
        <div {...zone} data-dragging={dragging || undefined} className="ads-drop">
          {ads.length ? (
            <ul className="grid grid-cols-2 gap-ws-7 sm:grid-cols-4">
              {ads.map((asset) => (
                <li key={asset.key} className="group/ad relative aspect-square overflow-hidden rounded-ws-card bg-ws-soft">
                  {asset.mime.startsWith("video/")
                    ? <video src={assetUrl(asset.key)} className="size-full object-contain" controls muted playsInline preload="metadata" aria-label={asset.name} />
                    : <a href={assetUrl(asset.key)} target="_blank" rel="noreferrer" className="block size-full"><img src={assetUrl(asset.key)} alt={asset.name} loading="lazy" className="size-full object-cover" /></a>}
                  <span className="absolute top-ws-4 right-ws-4 opacity-0 transition-opacity group-focus-within/ad:opacity-100 group-hover/ad:opacity-100 pointer-coarse:opacity-100">
                    <IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${asset.name}`} size="sm" preset="border" variant="secondary" onClick={() => patch((business) => ({ assets: business.assets.filter((item) => item.key !== asset.key) }))} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid min-h-[120px] place-items-center rounded-ws-card border border-dashed border-ws-static-base bg-ws-soft p-ws-9 text-center text-[13px] leading-[18px] text-ws-hint">Drop images or videos here.</div>
          )}
        </div>
      </BrandCard>
      <BrandCard
        shown
        title="Links"
        detail="Or point to where your ads live."
        action={<AddPopup id="ad-link" button="Add link" label="Link to your ads" placeholder="facebook.com/ads/library/…" onAdd={addLink} />}
      >
        <SoftTable label="Links">
          <Table.Head>
            <Table.Row>
              <Table.Header className="soft-key">Source</Table.Header>
              <Table.Header>Link</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {adLinks.length ? adLinks.map((item) => (
              <Table.Row key={item}>
                <Table.Cell><span className="block truncate">{sourceOf(item)}</span></Table.Cell>
                <Table.Cell>
                  <div className="soft-line">
                    <a href={item} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:underline">{item.replace(/^https:\/\/(www\.)?/, "")}</a>
                    <span className="soft-actions"><IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${item}`} size="sm" preset="ghost" variant="secondary" onClick={() => patch((business) => ({ adLinks: business.adLinks.filter((value) => value !== item) }))} /></span>
                  </div>
                </Table.Cell>
              </Table.Row>
            )) : (
              <Table.Row><Table.Cell colSpan={2}><Hint>Add your Meta Ad Library page, a Drive folder or a board.</Hint></Table.Cell></Table.Row>
            )}
          </Table.Body>
        </SoftTable>
      </BrandCard>
      <AdFiles kit={kit} onUpdate={onUpdate} />
    </div>
  );
}
