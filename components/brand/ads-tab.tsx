"use client";

import { useState, type ChangeEvent, type DragEvent } from "react";
import { Button, IconButton, InlineAlert, LinkButton, TextInput } from "@wideset/react";
import { Cancel01Icon, Delete02Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { assetUrl, uploadOne } from "@/components/onboarding-business";
import { Sheet } from "@/components/brand/sheet";
import type { BrandKit } from "@/lib/generate/types";

const RemoveIcon = hi(Delete02Icon);
const CloseIcon = hi(Cancel01Icon);
const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm";
const MAX_FILES = 40;

/** The ads the brand runs now, uploaded or linked by hand. Sets made in Adkin live under Generated and Recent. */
export function AdsTab({ kit, onUpdate }: { kit: BrandKit; onUpdate: (update: (kit: BrandKit) => BrandKit) => void }) {
  const { assets, adLinks } = kit.business;
  const ads = assets.filter((asset) => asset.kind === "ad" && /^(image|video)\//.test(asset.mime));
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  function patch(next: (business: BrandKit["business"]) => Partial<BrandKit["business"]>) {
    onUpdate((current) => ({ ...current, business: { ...current.business, ...next(current.business) } }));
  }

  async function addFiles(files: File[]) {
    setErrors([]);
    const usable = files.filter((file) => ACCEPT.split(",").includes(file.type));
    const free = MAX_FILES - assets.length;
    const failed: string[] = [];
    if (usable.length < files.length) failed.push("Only images and videos fit here. Brand guidelines go under Voice.");
    if (usable.length > free) failed.push(`You can keep ${MAX_FILES} files. Remove some to add more.`);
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

  function addLink() {
    const raw = link.trim();
    const value = /^https?:\/\//i.test(raw) ? raw.replace(/^http:/i, "https:") : `https://${raw}`;
    try {
      if (!new URL(value).hostname.includes(".")) throw new Error("no host");
    } catch {
      setLinkError("That doesn't look like a link.");
      return;
    }
    if (!adLinks.includes(value)) patch((business) => ({ adLinks: [...business.adLinks, value].slice(0, 12) }));
    setLink("");
  }

  const zone = {
    onDragOver: (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(false);
      const files = Array.from(event.dataTransfer.files);
      if (files.length) void addFiles(files);
    },
  };

  return (
    <section>
      <h2 className="typography-title-sm">Ads you use now</h2>
      <p className="typography-body-md mt-ws-3 text-ws-static-subtle">Upload the ads you are running, or link to where they live.</p>
      <div className="mt-ws-9 grid gap-ws-9">
        {ads.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-ws-7">
            {ads.map((asset) => (
              <li key={asset.key} className="group/ad relative aspect-square overflow-hidden rounded-ws-container-md border border-ws-static-subtle bg-ws-static-background">
                {asset.mime.startsWith("video/")
                  ? <video src={assetUrl(asset.key)} className="size-full object-contain" controls muted playsInline preload="metadata" aria-label={asset.name} />
                  : <a href={assetUrl(asset.key)} target="_blank" rel="noreferrer" className="block size-full"><img src={assetUrl(asset.key)} alt={asset.name} loading="lazy" className="size-full object-contain" /></a>}
                <span className="absolute top-ws-4 right-ws-4 opacity-0 transition-opacity group-focus-within/ad:opacity-100 group-hover/ad:opacity-100 pointer-coarse:opacity-100">
                  <IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${asset.name}`} size="xs" preset="border" variant="secondary" onClick={() => patch((business) => ({ assets: business.assets.filter((item) => item.key !== asset.key) }))} />
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div {...zone} data-dragging={dragging} className="onboarding-drop flex flex-wrap items-center justify-between gap-ws-9 rounded-ws-container-md px-ws-9 py-ws-9">
          <p className="typography-body-md flex items-center gap-ws-5 text-ws-static-subtle">
            <Hi icon={Upload04Icon} size={18} />
            <span aria-live="polite">{uploading ? `Uploading ${uploading} ${uploading === 1 ? "file" : "files"}…` : "Drop images or videos here"}</span>
          </p>
          <Button type="button" preset="border" variant="secondary" size="sm" disabled={uploading > 0} onClick={() => (document.getElementById("brand-ads") as HTMLInputElement | null)?.click()}>Choose files</Button>
          <input id="brand-ads" type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Upload ads" onChange={(event: ChangeEvent<HTMLInputElement>) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) void addFiles(files); }} />
        </div>
        {errors.map((message) => <InlineAlert key={message} status="error" persistent message={message} />)}
        <div>
          <form className="flex gap-ws-5" onSubmit={(event) => { event.preventDefault(); addLink(); }}>
            <TextInput className="min-w-0 flex-1" size="sm" aria-label="Link to your ads" placeholder="Or link your Meta Ad Library page, a Drive folder or a board" value={link} variant={linkError ? "danger" : "primary"} onChange={(event) => { setLink(event.target.value); setLinkError(null); }} />
            <Button type="submit" preset="border" variant="secondary" size="sm" disabled={!link.trim()}>Add link</Button>
          </form>
          {linkError ? <p role="alert" className="typography-body-sm mt-ws-3 text-ws-semantic-negative">{linkError}</p> : null}
        </div>
        {adLinks.length ? (
          <Sheet>
            <ul>
              {adLinks.map((item) => (
                <li key={item} className="flex items-center gap-ws-5 border-t border-ws-static-subtle py-ws-4 pr-ws-4 pl-ws-9 first:border-t-0">
                  <span className="min-w-0 flex-1 truncate"><LinkButton href={item} target="_blank" rel="noreferrer" size="sm" variant="secondary">{item.replace(/^https:\/\/(www\.)?/, "").slice(0, 80)}</LinkButton></span>
                  <IconButton type="button" icon={CloseIcon} aria-label={`Remove ${item}`} size="xs" preset="ghost" variant="secondary" onClick={() => patch((business) => ({ adLinks: business.adLinks.filter((value) => value !== item) }))} />
                </li>
              ))}
            </ul>
          </Sheet>
        ) : null}
      </div>
    </section>
  );
}
