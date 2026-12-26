"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button, FormField, InlineAlert, Modal, Table, TextInput } from "@wideset/react";
import { Upload01Icon } from "@hugeicons/core-free-icons";
import { BrandCard, Hint, SoftTable } from "@/components/brand/parts";
import { hi } from "@/components/hugeicon";
import { assetUrl, uploadOne } from "@/components/onboarding-business";
import { MAX_BRAND_FILES, type BrandAsset, type BrandKit } from "@/lib/generate/types";

const UploadIcon = hi(Upload01Icon);
type Kind = "screenshot" | "customer-logo" | "partner-logo" | "person";
type Shown = Kind | "photo" | "illustration";
type Focus = NonNullable<BrandAsset["focus"]>;

const PHOTOS = "image/png,image/jpeg,image/webp";
const KINDS: { kind: Kind; label: string; hint: string; accept: string; max: number; /** Opens the details after an upload, because an ad needs them. */ ask: boolean; blank: string }[] = [
  { kind: "screenshot", label: "Product screens", hint: "Product ads show your real screen. Adkin never draws one.", accept: PHOTOS, max: 12, ask: true, blank: "Untitled screen" },
  { kind: "customer-logo", label: "Customer logos", hint: "Three or more make a customer wall.", accept: `${PHOTOS},image/svg+xml`, max: 16, ask: false, blank: "" },
  { kind: "partner-logo", label: "Partner logos", hint: "Partnership ads put a partner's logo next to yours.", accept: `${PHOTOS},image/svg+xml`, max: 8, ask: true, blank: "Unnamed partner" },
  { kind: "person", label: "People", hint: "A photo of the person who said a quote.", accept: PHOTOS, max: 8, ask: true, blank: "Unnamed person" },
];

export async function measured(asset: BrandAsset, file: File): Promise<BrandAsset> {
  try {
    const picture = await createImageBitmap(file);
    const { width, height } = picture;
    picture.close();
    return { ...asset, width, height };
  } catch {
    return asset;
  }
}

/** The brand's own pictures that ads print as they are: screens, logos, faces. */
export function AdFiles({ kit, onUpdate }: { kit: BrandKit; onUpdate: (update: (kit: BrandKit) => BrandKit) => void }) {
  const { assets } = kit.business;
  const [busy, setBusy] = useState<Kind | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const change = (next: (assets: BrandAsset[]) => BrandAsset[]) => onUpdate((current) => ({ ...current, business: { ...current.business, assets: next(current.business.assets) } }));

  async function add({ kind, accept, max, ask }: (typeof KINDS)[number], files: File[]) {
    const usable = files.filter((file) => accept.split(",").includes(file.type));
    const free = Math.min(max - assets.filter((asset) => asset.kind === kind).length, MAX_BRAND_FILES - assets.length);
    const failed: string[] = [];
    if (usable.length < files.length) failed.push("Use PNG, JPG or WebP. Logos can also be SVG.");
    if (usable.length > free) failed.push(`${max} files fit here. Remove some to add more.`);
    const batch = usable.slice(0, Math.max(0, free));
    setErrors([]);
    setBusy(kind);
    let last: string | null = null;
    for (const file of batch) {
      try {
        const asset = await measured(await uploadOne(file, kind), file);
        change((current) => [...current, asset]);
        last = asset.key;
      } catch (caught) {
        failed.push(`${file.name}: ${caught instanceof Error ? caught.message : "The upload failed."}`);
      }
    }
    setBusy(null);
    setErrors(failed);
    if (ask && batch.length === 1 && last) setOpen(last);
  }

  const shown = assets.find((asset) => asset.key === open) ?? null;
  return (
    <BrandCard title="Files for ads" detail="Your real screens, logos and people. Ads print them as they are.">
      {errors.map((message) => <InlineAlert key={message} className="mb-ws-7" status="error" persistent message={message} />)}
      <SoftTable label="Files for ads">
        <Table.Head>
          <Table.Row>
            <Table.Header className="soft-key">Kind</Table.Header>
            <Table.Header>What ads use</Table.Header>
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {KINDS.map((item) => {
            // A picture read off the site shows here once the person has said yes to it, in Visuals.
            const own = assets.filter((asset) => asset.kind === item.kind && asset.verified !== false);
            return (
              <Table.Row key={item.kind}>
                <Table.Cell className="soft-muted">{item.label}</Table.Cell>
                <Table.Cell>
                  <div className="flex items-start gap-ws-7">
                    <div className="min-w-0 flex-1">
                      {own.length ? (
                        <ul className="flex flex-wrap gap-ws-5">
                          {own.map((asset) => (
                            <li key={asset.key}>
                              <button type="button" className="ad-file" data-kind={item.kind} aria-label={`Edit ${asset.label || asset.name}`} onClick={() => setOpen(asset.key)}>
                                <span className="ad-file-picture"><img src={assetUrl(asset.key)} alt="" loading="lazy" /></span>
                                {asset.label || item.blank ? <span className="ad-file-name" data-blank={asset.label ? undefined : ""}>{asset.label || item.blank}</span> : null}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : <Hint>{item.hint}</Hint>}
                    </div>
                    <UploadButton label={item.label} accept={item.accept} busy={busy === item.kind} disabled={busy !== null} onFiles={(files) => void add(item, files)} />
                  </div>
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </SoftTable>
      <FileDetails
        asset={shown}
        onClose={() => setOpen(null)}
        onSave={(patch) => { change((current) => current.map((asset) => (asset.key === open ? { ...asset, ...patch } : asset))); setOpen(null); }}
        onRemove={() => { change((current) => current.filter((asset) => asset.key !== open)); setOpen(null); }}
      />
    </BrandCard>
  );
}

function UploadButton({ label, accept, busy, disabled, onFiles }: { label: string; accept: string; busy: boolean; disabled: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button type="button" size="xs" preset="border" variant="secondary" disabled={disabled} aria-label={`Upload ${label.toLowerCase()}`} onClick={() => input.current?.click()}>
        <Button.Icon icon={UploadIcon} />
        {busy ? "Uploading…" : "Upload"}
      </Button>
      <input ref={input} type="file" multiple accept={accept} className="sr-only" tabIndex={-1} aria-label={`${label} files`} onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) onFiles(files); }} />
    </>
  );
}

/** What a file shows. On a screen also the one detail an ad may show alone. */
export function FileDetails({ asset, onClose, onSave, onRemove }: { asset: BrandAsset | null; onClose: () => void; onSave: (patch: Partial<BrandAsset>) => void; onRemove: () => void }) {
  // Kept while the dialog fades out, and filled in anew for each file.
  const [shown, setShown] = useState<BrandAsset | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [focus, setFocus] = useState<Focus | null>(null);
  if (asset && asset !== shown) {
    const [first = "", ...rest] = (asset.label ?? "").split(",").map((part) => part.trim());
    setShown(asset);
    setName(asset.kind === "person" ? first : asset.label ?? "");
    setRole(asset.kind === "person" ? rest.join(", ") : "");
    setFocus(asset.focus ?? null);
  }
  if (!shown) return null;
  const kind = shown.kind as Shown;
  // A photo or a drawing is looked at whole; a logo or a face only needs to be recognised.
  const picture = kind === "photo" || kind === "illustration";
  const text = {
    photo: { title: "Photo", label: "What it shows", placeholder: "The product on a desk", helper: "A few words, so the right ad picks it." },
    illustration: { title: "Illustration", label: "What it shows", placeholder: "Channels flowing into one inbox", helper: "A few words, so the right ad picks it." },
    screenshot: { title: "Product screen", label: "What it shows", placeholder: "Shared inbox", helper: "The feature, in a few words." },
    "customer-logo": { title: "Customer logo", label: "Company", placeholder: "Company name", helper: undefined },
    "partner-logo": { title: "Partner logo", label: "Partner", placeholder: "Company name", helper: undefined },
    person: { title: "Person", label: "Name", placeholder: "Jane Cooper", helper: "Exactly as in the quote, so the photo goes with the right words." },
  }[kind];
  return (
    <Modal open={asset !== null} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Modal.Content className={kind === "screenshot" || picture ? "w-[640px]" : "w-[440px]"}>
        <Modal.Header>
          <Modal.Title>{text.title}</Modal.Title>
          <Modal.Description className="sr-only">{shown.name}</Modal.Description>
        </Modal.Header>
        <form onSubmit={(event) => { event.preventDefault(); onSave({ label: [name.trim(), role.trim()].filter(Boolean).join(", ") || undefined, ...(kind === "screenshot" ? { focus: focus ?? undefined } : {}) }); }}>
          <Modal.Body className="grid gap-ws-9">
            {kind === "screenshot"
              ? <FocusPicker src={assetUrl(shown.key)} value={focus} onChange={setFocus} />
              : <div className={`soft-box grid place-items-center ${picture ? "p-ws-5" : "h-[120px] p-ws-9"}`}><img src={assetUrl(shown.key)} alt="" className={`max-w-full rounded-ws-control-md object-contain ${picture ? "max-h-[360px]" : "max-h-[96px]"}`} /></div>}
            <FormField label={text.label} htmlFor="ad-file-name" helperText={text.helper}>
              <TextInput id="ad-file-name" autoComplete="off" placeholder={text.placeholder} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
            </FormField>
            {kind === "person" ? (
              <FormField label="Role" htmlFor="ad-file-role">
                <TextInput id="ad-file-role" autoComplete="off" placeholder="Head of Support, Acme" maxLength={60} value={role} onChange={(event) => setRole(event.target.value)} />
              </FormField>
            ) : null}
          </Modal.Body>
          <Modal.Footer>
            <Button type="button" size="sm" preset="border" variant="secondary" className="mr-auto" onClick={onRemove}>Remove</Button>
            <Button type="button" size="sm" preset="border" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="sm">Save</Button>
          </Modal.Footer>
        </form>
      </Modal.Content>
    </Modal>
  );
}

const LEAST = 0.12;
const inside = (box: Focus): Focus => {
  const w = Math.min(1, Math.max(LEAST, box.w));
  const h = Math.min(1, Math.max(LEAST, box.h));
  return { w, h, x: Math.min(1 - w, Math.max(0, box.x)), y: Math.min(1 - h, Math.max(0, box.y)) };
};

/** Drag over the screen to mark one detail. A phone-size ad cannot show a whole app, but it can show one part of it well. */
function FocusPicker({ src, value, onChange }: { src: string; value: Focus | null; onChange: (value: Focus | null) => void }) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const at = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (event.clientX - box.x) / box.width)), y: Math.min(1, Math.max(0, (event.clientY - box.y) / box.height)) };
  };
  function drag(event: PointerEvent<HTMLElement>) {
    if (!from.current) return;
    const to = at(event);
    const [w, h] = [Math.abs(to.x - from.current.x), Math.abs(to.y - from.current.y)];
    if (w > 0.02 && h > 0.02) onChange({ x: Math.min(to.x, from.current.x), y: Math.min(to.y, from.current.y), w, h });
  }
  function nudge(event: KeyboardEvent<HTMLElement>) {
    const step = ({ ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] } as Record<string, [number, number]>)[event.key];
    if (!step) return;
    event.preventDefault();
    const now = value ?? { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    onChange(inside(event.shiftKey ? { ...now, w: now.w + step[0], h: now.h + step[1] } : { ...now, x: now.x + step[0], y: now.y + step[1] }));
  }
  return (
    <div className="grid gap-ws-5">
      <div
        className="focus-pick"
        role="group"
        tabIndex={0}
        aria-label="The detail ads show. Arrow keys move it, Shift and an arrow key change its size."
        onKeyDown={nudge}
        onPointerDown={(event) => { from.current = at(event); event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={drag}
        onPointerUp={() => { if (from.current && value) onChange(inside(value)); from.current = null; }}
        onPointerCancel={() => { from.current = null; }}
      >
        <img src={src} alt="" draggable={false} />
        {value ? <span className="focus-box" style={{ left: `${value.x * 100}%`, top: `${value.y * 100}%`, width: `${value.w * 100}%`, height: `${value.h * 100}%` }} /> : null}
      </div>
      <div className="flex items-center justify-between gap-ws-7 text-[13px] leading-[18px]">
        <Hint>{value ? "Ads show this part up close." : "Drag over the part an ad should show up close."}</Hint>
        {value ? <Button type="button" size="xs" preset="ghost" variant="secondary" onClick={() => onChange(null)}>Show the whole screen</Button> : null}
      </div>
    </div>
  );
}
