"use client";

import { useRef, useState } from "react";
import { Button, DropdownMenu, IconButton, InlineAlert, LinkButton } from "@wideset/react";
import { Cancel01Icon, Tick02Icon, Upload01Icon } from "@hugeicons/core-free-icons";
import { FileDetails, measured } from "@/components/brand/ad-files";
import { EmptyState } from "@/components/empty-state";
import { Hi, hi } from "@/components/hugeicon";
import { assetUrl, uploadOne } from "@/components/onboarding-business";
import { MAX_BRAND_FILES, type BrandAsset, type BrandKit } from "@/lib/generate/types";

const UploadIcon = hi(Upload01Icon);
const RemoveIcon = hi(Cancel01Icon);

type VisualKind = "screenshot" | "photo" | "illustration";
const PHOTOS = "image/png,image/jpeg,image/webp";
const KINDS: { kind: VisualKind; label: string; hint: string; accept: string }[] = [
  { kind: "screenshot", label: "Product screen", hint: "Shown in a frame, as it is", accept: PHOTOS },
  { kind: "photo", label: "Photo", hint: "Your product or your people", accept: PHOTOS },
  { kind: "illustration", label: "Illustration", hint: "A drawing from your site", accept: `${PHOTOS},image/svg+xml` },
];

/** The brand's own pictures an ad can show: its product screens, photos and illustrations. */
export const isVisual = (asset: BrandAsset): boolean => asset.kind === "screenshot" || asset.kind === "photo" || asset.kind === "illustration";
/** Read off the site and still waiting for the person's yes. */
export const suggestedVisuals = (kit: BrandKit): BrandAsset[] => kit.business.assets.filter((asset) => isVisual(asset) && asset.verified === false);

type Update = (update: (kit: BrandKit) => BrandKit) => void;
export type Visuals = ReturnType<typeof useVisuals>;

/** Reading the site's pictures and uploading one's own. The page header starts both, the tab shows how they went. */
export function useVisuals(onUpdate: Update, beforeRead: () => void) {
  const [reading, setReading] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const change = (next: (assets: BrandAsset[]) => BrandAsset[]) => onUpdate((current) => ({ ...current, business: { ...current.business, assets: next(current.business.assets) } }));

  async function read() {
    if (reading) return;
    beforeRead();
    setReading(true);
    setErrors([]);
    setNote(null);
    try {
      const response = await fetch("/api/generate/visuals", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { assets?: BrandAsset[]; unread?: boolean; error?: string };
      if (!response.ok) throw new Error(payload.error || "The site could not be read. Try again in a moment.");
      const found = payload.assets ?? [];
      let added = 0;
      change((current) => {
        const have = new Set(current.map((asset) => asset.key));
        const fresh = found.filter((asset) => !have.has(asset.key)).slice(0, Math.max(0, MAX_BRAND_FILES - current.length));
        added = fresh.length;
        return fresh.length ? [...current, ...fresh] : current;
      });
      if (payload.unread) setErrors(["The pictures could not be looked at just now. Try again in a moment."]);
      else if (!found.length) setNote("No pictures an ad could show were found on your site. Upload your own.");
      else if (!added) setNote("Nothing new on your site since the last time.");
    } catch (caught) {
      setErrors([caught instanceof Error ? caught.message : "The site could not be read. Try again in a moment."]);
    } finally {
      setReading(false);
    }
  }

  async function upload(kind: VisualKind, files: File[]) {
    const accept = KINDS.find((item) => item.kind === kind)?.accept.split(",") ?? [];
    const usable = files.filter((file) => accept.includes(file.type));
    const failed: string[] = [];
    if (usable.length < files.length) failed.push(kind === "illustration" ? "Use PNG, JPG, WebP or SVG." : "Use PNG, JPG or WebP.");
    setErrors([]);
    setNote(null);
    setUploading(usable.length);
    let full = false;
    for (const file of usable) {
      try {
        const asset = await measured(await uploadOne(file, kind), file);
        change((current) => {
          full = current.length >= MAX_BRAND_FILES;
          return full ? current : [...current, { ...asset, source: "upload" as const }];
        });
      } catch (caught) {
        failed.push(`${file.name}: ${caught instanceof Error ? caught.message : "The upload failed."}`);
      }
      setUploading((left) => Math.max(0, left - 1));
    }
    if (full) failed.push(`${MAX_BRAND_FILES} files fit in a brand. Remove some to add more.`);
    setUploading(0);
    setErrors(failed);
  }

  return { reading, uploading, errors, note, read, upload, change };
}

/** Upload, then which of the three kinds it is: an ad frames a screen and fills its space with a photo. */
export function VisualsUpload({ visuals, primary = true }: { visuals: Visuals; primary?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<VisualKind>("screenshot");
  const busy = visuals.uploading > 0;
  return (
    <>
      <DropdownMenu>
        <DropdownMenu.Trigger asChild>
          <Button type="button" size="sm" {...(primary ? {} : { preset: "border" as const, variant: "secondary" as const })} className="shrink-0" disabled={busy}>
            <Button.Icon icon={UploadIcon} />
            <span aria-live="polite">{busy ? "Uploading…" : "Upload"}</span>
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end" className="w-[240px]">
          {KINDS.map((item) => (
            <DropdownMenu.Item
              key={item.kind}
              onSelect={() => {
                setKind(item.kind);
                // The menu closes first; the picker opens once the field has the kind's file types.
                setTimeout(() => input.current?.click(), 0);
              }}
            >
              <span className="grid">
                <span>{item.label}</span>
                <span className="text-[12px] leading-[16px] text-ws-hint">{item.hint}</span>
              </span>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu>
      <input
        ref={input}
        type="file"
        multiple
        accept={KINDS.find((item) => item.kind === kind)?.accept}
        className="sr-only"
        tabIndex={-1}
        aria-label="Pictures for your ads"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) void visuals.upload(kind, files);
        }}
      />
    </>
  );
}

const KIND_NAME: Record<VisualKind, string> = { screenshot: "Product screen", photo: "Photo", illustration: "Illustration" };

function Picture({ asset, onUse, onRemove, onOpen }: { asset: BrandAsset; onUse?: () => void; onRemove: () => void; onOpen: () => void }) {
  const name = asset.label || asset.feature || KIND_NAME[asset.kind as VisualKind];
  // The thumbnail keeps the part an ad would show in view.
  const at = asset.focus ? `${Math.round((asset.focus.x + asset.focus.w / 2) * 100)}% ${Math.round((asset.focus.y + asset.focus.h / 2) * 100)}%` : undefined;
  return (
    <li className="visual">
      <div className="visual-frame">
        <button type="button" className="visual-thumb" aria-label={`${name}: details`} onClick={onOpen}>
          <img src={assetUrl(asset.key)} alt="" loading="lazy" style={at ? { objectPosition: at } : undefined} />
        </button>
        {onUse ? null : <span className="visual-check"><Hi icon={Tick02Icon} size={12} /><span className="sr-only">In your ads</span></span>}
        {onUse ? <div className="visual-use"><Button type="button" size="xs" preset="border" variant="secondary" aria-label={`Use ${name} in ads`} onClick={onUse}>Use in ads</Button></div> : null}
        <IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${name}`} size="sm" preset="border" variant="secondary" className="visual-remove" onClick={onRemove} />
      </div>
      <p className="visual-name" title={name}>{name}</p>
    </li>
  );
}

function Group({ title, count, action, children }: { title: string; count: number; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="sect">
      <div className="mb-ws-8 flex min-h-[24px] items-center gap-ws-5">
        <h2 className="sect-title">{title}</h2>
        <span className="sect-sub tabular-nums">{count}</span>
        {action ? <div className="ml-auto">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** The pictures ads may show: what the site offers waits for a yes, what the person approved or uploaded is in use. */
export function VisualsTab({ kit, visuals }: { kit: BrandKit; visuals: Visuals }) {
  const [open, setOpen] = useState<string | null>(null);
  const all = kit.business.assets.filter(isVisual);
  const waiting = all.filter((asset) => asset.verified === false);
  const used = all.filter((asset) => asset.verified !== false);
  const { change } = visuals;
  const use = (keys: string[]) => change((current) => current.map((asset) => (keys.includes(asset.key) ? { ...asset, verified: true } : asset)));
  const remove = (key: string) => change((current) => current.filter((asset) => asset.key !== key));
  const shown = all.find((asset) => asset.key === open) ?? null;
  const alerts = (
    <>
      {visuals.errors.map((message) => <InlineAlert key={message} className="mb-ws-9" status="error" persistent message={message} />)}
      {visuals.note ? <InlineAlert className="mb-ws-9" status="info" persistent message={visuals.note} /> : null}
    </>
  );

  if (!all.length) {
    return (
      <div>
        {alerts}
        <div className="soft-box flex min-h-[420px]">
          {visuals.reading ? (
            <EmptyState art="reading" title="Looking through your site" description="Adkin opens your pages and picks the screens, photos and drawings an ad could show. It takes a minute or two." />
          ) : (
            <EmptyState
              art="pictures"
              title="No pictures yet"
              description={kit.website ? "Ads look best with your real product in them. Adkin can pick the pictures off your site, or you can upload your own." : "Ads look best with your real product in them. Upload your product screens, photos or illustrations."}
              action={kit.website ? <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => void visuals.read()}>Find pictures on my site</Button> : <VisualsUpload visuals={visuals} primary={false} />}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      {alerts}
      {waiting.length ? (
        <Group
          title="Suggested"
          count={waiting.length}
          action={waiting.length > 1 ? <LinkButton asChild variant="secondary" size="sm" className="visual-all"><button type="button" onClick={() => use(waiting.map((asset) => asset.key))}>Use all</button></LinkButton> : null}
        >
          <ul className="visuals">
            {waiting.map((asset) => <Picture key={asset.key} asset={asset} onUse={() => use([asset.key])} onRemove={() => remove(asset.key)} onOpen={() => setOpen(asset.key)} />)}
          </ul>
        </Group>
      ) : null}
      <Group title="In your ads" count={used.length}>
        {used.length ? (
          <ul className="visuals">
            {used.map((asset) => <Picture key={asset.key} asset={asset} onRemove={() => remove(asset.key)} onOpen={() => setOpen(asset.key)} />)}
          </ul>
        ) : <p className="sect-sub">None yet. Choose Use in ads on a suggested picture, or upload your own.</p>}
      </Group>
      <FileDetails
        asset={shown}
        onClose={() => setOpen(null)}
        onSave={(patch) => { change((current) => current.map((asset) => (asset.key === open ? { ...asset, ...patch } : asset))); setOpen(null); }}
        onRemove={() => { if (open) remove(open); setOpen(null); }}
      />
    </div>
  );
}
