"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Button, IconButton, InlineAlert, Table } from "@wideset/react";
import { Delete02Icon, Upload01Icon } from "@hugeicons/core-free-icons";
import { AdFiles } from "@/components/brand/ad-files";
import { AddPopup } from "@/components/brand/add-popup";
import { BrandCard, Hint, SoftTable } from "@/components/brand/parts";
import { hi } from "@/components/hugeicon";
import { hostOf } from "@/components/onboarding-bento";
import { assetUrl, uploadOne } from "@/components/onboarding-business";
import { MAX_BRAND_FILES, type BrandKit } from "@/lib/generate/types";

const RemoveIcon = hi(Delete02Icon);
const UploadIcon = hi(Upload01Icon);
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

/** The ads the brand runs now, uploaded or linked by hand. Sets made in Adkin live under Generated and Recents. */
export function AdsTab({ kit, onUpdate }: { kit: BrandKit; onUpdate: (update: (kit: BrandKit) => BrandKit) => void }) {
  const { assets, adLinks } = kit.business;
  const ads = assets.filter((asset) => asset.kind === "ad" && /^(image|video)\//.test(asset.mime));
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);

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
    <div className="grid gap-ws-9">
      <BrandCard
        title="Ads you use now"
        detail={<span aria-live="polite">{uploading ? `Uploading ${uploading} ${uploading === 1 ? "file" : "files"}…` : "Upload the ads you are running."}</span>}
        action={(
          <Button type="button" size="sm" preset="border" variant="secondary" disabled={uploading > 0} onClick={() => input.current?.click()}>
            <Button.Icon icon={UploadIcon} />
            Upload
          </Button>
        )}
      >
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Upload ads" onChange={(event: ChangeEvent<HTMLInputElement>) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) void addFiles(files); }} />
        {errors.map((message) => <InlineAlert key={message} className="mb-ws-7" status="error" persistent message={message} />)}
        <div {...zone} data-dragging={dragging || undefined} className="ads-drop">
          {ads.length ? (
            <ul className="grid grid-cols-2 gap-ws-7 sm:grid-cols-4">
              {ads.map((asset) => (
                <li key={asset.key} className="group/ad relative aspect-square overflow-hidden rounded-ws-container-sm bg-ws-soft">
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
            <div className="grid min-h-[120px] place-items-center rounded-ws-container-sm border border-dashed border-ws-static-base bg-ws-soft p-ws-9 text-center text-[13px] leading-[18px] text-ws-hint">Drop images or videos here.</div>
          )}
        </div>
      </BrandCard>
      <BrandCard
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
