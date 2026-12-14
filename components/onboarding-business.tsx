"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import {
  Button,
  Chip,
  FileItem,
  FileUpload,
  FormField,
  IconButton,
  InlineAlert,
  StatusBadge,
  TextInput,
  Textarea,
  Tile,
} from "@wideset/react";
import {
  Add01Icon,
  Briefcase01Icon,
  Building03Icon,
  Calendar03Icon,
  Cancel01Icon,
  Delete02Icon,
  Facebook02Icon,
  Linkedin01Icon,
  Megaphone01Icon,
  Money03Icon,
  Presentation01Icon,
  Rocket01Icon,
  UserAdd01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import {
  AD_GOALS,
  type AdGoal,
  type BrandAsset,
  type BrandAssetKind,
  type BrandKit,
  type BusinessProfile,
  type Competitor,
  type Platform,
  type SellsTo,
} from "@/lib/generate/types";

const GOAL_ICONS: Record<AdGoal, ReturnType<typeof hi>> = {
  leads: hi(UserAdd01Icon),
  demos: hi(Calendar03Icon),
  signups: hi(Rocket01Icon),
  sales: hi(Money03Icon),
  awareness: hi(Megaphone01Icon),
  events: hi(Presentation01Icon),
  hiring: hi(Briefcase01Icon),
};
const LinkedInIcon = hi(Linkedin01Icon);
const MetaIcon = hi(Facebook02Icon);
const CompanyIcon = hi(Building03Icon);
const PeopleIcon = hi(UserGroupIcon);
const AddIcon = hi(Add01Icon);
const RemoveIcon = hi(Delete02Icon);
const CloseIcon = hi(Cancel01Icon);

export type ReadingState = { host: string; stage: string; busy: boolean; ready: boolean; error: string | null };

/** The page's heading block. Same scale as the other onboarding steps. */
function Heading({ title, body }: { title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="text-[40px] leading-[44px] font-medium tracking-[-0.025em]">{title}</h1>
      {body ? <p className="typography-body-md mt-ws-7 max-w-md text-ws-static-subtle">{body}</p> : null}
    </div>
  );
}

function Footer({ onBack, onNext, nextLabel, nextDisabled, aside }: { onBack?: () => void; onNext: () => void; nextLabel: string; nextDisabled?: boolean; aside?: ReactNode }) {
  return (
    <div className="mt-ws-14 flex items-center gap-ws-5 border-t border-ws-static-subtle pt-ws-12">
      {onBack ? <Button type="button" preset="border" variant="secondary" onClick={onBack}>Back</Button> : null}
      <div className="ml-auto flex items-center gap-ws-7">
        {aside}
        <Button type="button" onClick={onNext} disabled={nextDisabled}>{nextLabel}</Button>
      </div>
    </div>
  );
}

/** Step: questions the site cannot answer, asked while it is read. */
export function AboutStep({ business, reading, onChange, onBack, onNext }: {
  business: BusinessProfile;
  reading: ReadingState;
  onChange: (next: BusinessProfile) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  function toggleGoal(goal: AdGoal, on: boolean) {
    const goals = on ? [...business.goals.filter((item) => item !== goal), goal].slice(0, 3) : business.goals.filter((item) => item !== goal);
    onChange({ ...business, goals });
  }
  function togglePlatform(platform: Platform, on: boolean) {
    const platforms = on ? Array.from(new Set([...business.platforms, platform])) : business.platforms.filter((item) => item !== platform);
    onChange({ ...business, platforms });
  }
  const full = business.goals.length >= 3;
  return (
    <div className="flex flex-col">
      <Heading title="What should the ads do?" body="Pick up to three. The first one you pick is the main goal, and every ad is written for it." />
      <div className="mt-ws-12 grid gap-ws-5 sm:grid-cols-2" role="group" aria-label="Ad goals">
        {AD_GOALS.map((goal) => {
          const order = business.goals.indexOf(goal.id);
          const checked = order >= 0;
          return (
            <Tile.Checkbox
              key={goal.id}
              icon={GOAL_ICONS[goal.id]}
              title={order === 0 ? `${goal.label} · main` : goal.label}
              description={goal.detail}
              checked={checked}
              disabled={!checked && full}
              onCheckedChange={(value) => toggleGoal(goal.id, value === true)}
            >
              <Tile.Indicator />
            </Tile.Checkbox>
          );
        })}
      </div>

      <h2 className="typography-title-sm mt-ws-14" id="platforms-label">Where do you run ads?</h2>
      <div className="mt-ws-7 grid gap-ws-5 sm:grid-cols-2" role="group" aria-labelledby="platforms-label">
        <Tile.Checkbox icon={LinkedInIcon} title="LinkedIn" description="Sponsored content" checked={business.platforms.includes("LinkedIn")} onCheckedChange={(value) => togglePlatform("LinkedIn", value === true)}><Tile.Indicator /></Tile.Checkbox>
        <Tile.Checkbox icon={MetaIcon} title="Meta" description="Facebook and Instagram" checked={business.platforms.includes("Meta")} onCheckedChange={(value) => togglePlatform("Meta", value === true)}><Tile.Indicator /></Tile.Checkbox>
      </div>

      <h2 className="typography-title-sm mt-ws-14" id="sells-label">Who do you sell to?</h2>
      <Tile.RadioGroup aria-labelledby="sells-label" className="mt-ws-7 grid gap-ws-5 sm:grid-cols-3" value={business.sellsTo ?? ""} onValueChange={(value) => onChange({ ...business, sellsTo: value as SellsTo })}>
        <Tile.Radio value="b2b" icon={CompanyIcon} title="Companies" description="B2B" />
        <Tile.Radio value="b2c" icon={PeopleIcon} title="People" description="B2C" />
        <Tile.Radio value="both" title="Both" description="B2B and B2C" />
      </Tile.RadioGroup>

      <Footer onBack={onBack} onNext={onNext} nextLabel={reading.ready ? "Continue" : "Continue while we read"} nextDisabled={business.goals.length === 0} />
    </div>
  );
}

function ListEditor<T>({ label, items, empty, render, onAdd, addLabel, onRemove }: {
  label: string;
  items: T[];
  empty: string;
  render: (item: T, index: number) => ReactNode;
  onAdd: () => void;
  addLabel: string;
  onRemove: (index: number) => void;
}) {
  return (
    <section className="mt-ws-14">
      <h2 className="typography-title-sm">{label}</h2>
      {items.length === 0 ? <p className="typography-body-sm mt-ws-5 text-ws-static-subtle">{empty}</p> : null}
      <div className="mt-ws-7 grid gap-ws-7">
        {items.map((item, index) => (
          <div key={index} className="flex items-start gap-ws-5">
            <div className="grid min-w-0 flex-1 gap-ws-5">{render(item, index)}</div>
            <IconButton icon={RemoveIcon} aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} variant="secondary" preset="ghost" size="sm" onClick={() => onRemove(index)} />
          </div>
        ))}
      </div>
      <Button type="button" preset="ghost" variant="secondary" size="sm" className="mt-ws-5" onClick={onAdd}>
        <Button.Icon icon={AddIcon} />
        {addLabel}
      </Button>
    </section>
  );
}

function TextBlock({ id, label, helper, value, onChange, rows = 2 }: { id: string; label: string; helper?: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <FormField label={label} htmlFor={id} helperText={helper} className="mt-ws-12">
      <Textarea id={id} value={value} rows={rows} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

/** Step: the business as the site was read, every field editable. */
/** The business step before the site is read: the form's outline, filled in by itself when the reading lands. */
export function ProfileWaiting({ reading, onBack, onRetry }: { reading: ReadingState; onBack: () => void; onRetry: () => void }) {
  const failed = Boolean(reading.error) && !reading.busy;
  return (
    <div className="flex flex-col">
      <Heading
        title={failed ? "We could not read the site" : `Reading ${reading.host || "your site"}`}
        body={failed ? "Try the address again, or use another page of the site." : "What you sell and who buys it fill in here by themselves. It takes about a minute."}
      />
      {failed ? <InlineAlert className="mt-ws-12" status="error" persistent message={reading.error ?? "Could not read the site."} /> : null}
      <div className="mt-ws-14 space-y-ws-12" aria-busy={!failed}>
        {["What you do", "What you sell", "Who buys it"].map((label) => (
          <div key={label}>
            <p className="typography-label-sm text-ws-static-subtle">{label}</p>
            <div className={`mt-ws-5 h-14 rounded-ws-container-md bg-ws-static-container ${failed ? "" : "motion-safe:animate-pulse"}`} />
          </div>
        ))}
      </div>
      <Footer onBack={onBack} onNext={onRetry} nextLabel={failed ? "Try another site" : "Continue"} nextDisabled={!failed} />
    </div>
  );
}

export function ProfileStep({ kit, onChange, onBack, onNext }: { kit: BrandKit; onChange: (kit: BrandKit) => void; onBack: () => void; onNext: () => void }) {
  const business = kit.business;
  const [customer, setCustomer] = useState("");
  function set(patch: Partial<BusinessProfile>) {
    onChange({ ...kit, business: { ...business, ...patch } });
  }
  const thin = !business.summary && business.products.length === 0;
  return (
    <div className="flex flex-col">
      <Heading title={`Here's ${kit.name}, as we read it`} body="Fix anything that is off. Every ad is written from this, so the closer it is, the better they get." />
      {thin ? (
        <InlineAlert className="mt-ws-12" status="warning" persistent title="The site gave us little to go on" message="Fill in what you sell and who buys it. It takes a minute and makes the biggest difference." />
      ) : null}

      <TextBlock id="biz-summary" label="What you do" helper="One or two sentences." value={business.summary} onChange={(summary) => set({ summary })} />

      <ListEditor
        label="What you sell"
        items={business.products}
        empty="No products were found on the site."
        addLabel="Add a product"
        onAdd={() => set({ products: [...business.products, { name: "", detail: "", price: "" }] })}
        onRemove={(index) => set({ products: business.products.filter((_, item) => item !== index) })}
        render={(product, index) => {
          const update = (patch: Partial<typeof product>) => set({ products: business.products.map((item, at) => (at === index ? { ...item, ...patch } : item)) });
          return (
            <>
              <div className="grid gap-ws-5 sm:grid-cols-[minmax(0,1fr)_140px]">
                <TextInput aria-label={`Product ${index + 1} name`} placeholder="Product" value={product.name} onChange={(event) => update({ name: event.target.value })} />
                <TextInput aria-label={`Product ${index + 1} price`} placeholder="Price" value={product.price} onChange={(event) => update({ price: event.target.value })} />
              </div>
              <TextInput aria-label={`Product ${index + 1} description`} placeholder="What it does, in one line" value={product.detail} onChange={(event) => update({ detail: event.target.value })} />
            </>
          );
        }}
      />

      <ListEditor
        label="Who buys"
        items={business.buyers}
        empty="No buyer segments yet. Add the people who sign off on the purchase."
        addLabel="Add a buyer segment"
        onAdd={() => set({ buyers: [...business.buyers, { name: "", detail: "", share: null }] })}
        onRemove={(index) => set({ buyers: business.buyers.filter((_, item) => item !== index) })}
        render={(buyer, index) => {
          const update = (patch: Partial<typeof buyer>) => set({ buyers: business.buyers.map((item, at) => (at === index ? { ...item, ...patch } : item)) });
          return (
            <>
              <div className="grid gap-ws-5 sm:grid-cols-[minmax(0,1fr)_100px]">
                <TextInput aria-label={`Buyer ${index + 1}`} placeholder="e.g. Heads of marketing at SaaS scale-ups" value={buyer.name} onChange={(event) => update({ name: event.target.value })} />
                <TextInput aria-label={`Buyer ${index + 1} share in percent`} placeholder="Share %" inputMode="numeric" value={buyer.share ?? ""} onChange={(event) => {
                  const share = Number.parseInt(event.target.value, 10);
                  update({ share: Number.isFinite(share) ? Math.max(0, Math.min(100, share)) : null });
                }} />
              </div>
              <TextInput aria-label={`Buyer ${index + 1} reason`} placeholder="Why they buy" value={buyer.detail} onChange={(event) => update({ detail: event.target.value })} />
            </>
          );
        }}
      />

      <TextBlock id="biz-problem" label="The problem you solve" value={business.problem} onChange={(problem) => set({ problem })} />
      <TextBlock id="biz-positioning" label="Positioning" helper="How you place yourself against the alternatives." value={business.positioning} onChange={(positioning) => set({ positioning })} />
      <TextBlock id="biz-edge" label="What only you do" value={business.edge} onChange={(edge) => set({ edge })} />
      <TextBlock id="biz-proof" label="Proof" helper="Numbers, ratings and results, one per line. Ads only use numbers from here." rows={3} value={kit.proof.join("\n")} onChange={(value) => onChange({ ...kit, proof: value.split("\n").map((line) => line.trimStart()).slice(0, 6) })} />
      <TextBlock id="biz-voice" label="Voice" helper="How you write." value={kit.voice} onChange={(voice) => onChange({ ...kit, voice })} />

      <section className="mt-ws-14">
        <h2 className="typography-title-sm" id="customers-label">Customers you can name</h2>
        <p className="typography-body-sm mt-ws-3 text-ws-static-subtle">Logos and names an ad may show as social proof.</p>
        <div className="mt-ws-7 flex flex-wrap gap-ws-5" aria-labelledby="customers-label" role="list">
          {business.customers.map((name) => (
            <Chip key={name} size="sm" role="listitem">
              <Chip.Label>{name}</Chip.Label>
              <Chip.IconButton icon={CloseIcon} aria-label={`Remove ${name}`} onClick={() => set({ customers: business.customers.filter((item) => item !== name) })} />
            </Chip>
          ))}
        </div>
        <form className="mt-ws-7 flex max-w-sm gap-ws-5" onSubmit={(event) => {
          event.preventDefault();
          const name = customer.trim();
          if (name && !business.customers.includes(name)) set({ customers: [...business.customers, name].slice(0, 16) });
          setCustomer("");
        }}>
          <TextInput aria-label="Customer name" placeholder="Add a customer" value={customer} onChange={(event) => setCustomer(event.target.value)} size="sm" />
          <Button type="submit" preset="border" variant="secondary" size="sm" disabled={!customer.trim()}>Add</Button>
        </form>
      </section>

      <Footer onBack={onBack} onNext={onNext} nextLabel="Looks right" />
    </div>
  );
}

type Upload = { id: string; kind: BrandAssetKind; name: string; mime: string; size: number; state: "uploading" | "error"; error?: string };

const FILE_GROUPS: { kind: BrandAssetKind; title: string; body: string; accept: string; multiple: boolean }[] = [
  { kind: "manual", title: "Brand manual", body: "A PDF up to 60 MB. We read its rules for tone, colors, type and what never to do.", accept: "application/pdf", multiple: false },
  { kind: "ad", title: "Ads you ran before", body: "Images or videos. They show the style that already works for you.", accept: "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm", multiple: true },
  { kind: "screenshot", title: "Product screenshots", body: "The real product. B2B ads lean on it, and an image model can't invent it.", accept: "image/png,image/jpeg,image/webp", multiple: true },
  { kind: "customer-logo", title: "Customer logos", body: "Logos you're allowed to show as social proof.", accept: "image/png,image/jpeg,image/webp,image/svg+xml", multiple: true },
];

export function assetUrl(key: string): string {
  return `/api/brand/assets/${key.split("/").map(encodeURIComponent).join("/")}`;
}

function sizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function uploadOne(file: File, kind: BrandAssetKind): Promise<BrandAsset> {
  const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
  const sign = await fetch("/api/brand/assets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, mime, size: file.size }),
  });
  const signed = (await sign.json().catch(() => ({}))) as { key?: string; uploadUrl?: string; error?: string };
  if (!sign.ok || !signed.key || !signed.uploadUrl) throw new Error(signed.error || "The upload did not start.");
  const form = new FormData();
  form.append("cacheControl", "3600");
  form.append("", file);
  const put = await fetch(signed.uploadUrl, { method: "PUT", body: form, headers: { "x-upsert": "true" } });
  if (!put.ok) throw new Error("The upload failed. Try again.");
  return { key: signed.key, kind, name: file.name.slice(0, 140), mime, size: file.size, addedAt: new Date().toISOString() };
}

function FileGroup({ group, assets, uploads, onFiles, onRemove, extra }: {
  group: (typeof FILE_GROUPS)[number];
  assets: BrandAsset[];
  uploads: Upload[];
  onFiles: (files: File[]) => void;
  onRemove: (key: string) => void;
  extra?: ReactNode;
}) {
  const inputId = `file-input-${group.kind}`;
  const [dragging, setDragging] = useState(false);
  const full = !group.multiple && (assets.length > 0 || uploads.some((item) => item.state === "uploading"));
  function drop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length) onFiles(group.multiple ? files : files.slice(0, 1));
  }
  return (
    <section className="mt-ws-14">
      <h2 className="typography-title-sm">{group.title}</h2>
      <p className="typography-body-sm mt-ws-3 text-ws-static-subtle">{group.body}</p>
      {full ? null : (
        <FileUpload
          className="mt-ws-7"
          browse
          onBrowse={() => (document.getElementById(inputId) as HTMLInputElement | null)?.click()}
          isDragActive={dragging}
          labels={{ dropzone: group.multiple ? "Drop files here" : "Drop the PDF here" }}
          zoneProps={{
            onDragOver: (event) => { event.preventDefault(); setDragging(true); },
            onDragLeave: () => setDragging(false),
            onDrop: drop,
          }}
          inputProps={{
            id: inputId,
            accept: group.accept,
            multiple: group.multiple,
            "aria-label": `Add ${group.title.toLowerCase()}`,
            onChange: (event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length) onFiles(files);
            },
          }}
        />
      )}
      {assets.length || uploads.length ? (
        <div className="mt-ws-7 grid gap-ws-5">
          {assets.map((asset) => (
            <FileItem key={asset.key} onRemove={() => onRemove(asset.key)}>
              {asset.mime.startsWith("image/") ? <FileItem.Thumbnail src={assetUrl(asset.key)} alt="" /> : <FileItem.Thumbnail name={asset.name} mimeType={asset.mime} />}
              <FileItem.Title>{asset.name}</FileItem.Title>
              <FileItem.Description>{sizeLabel(asset.size)}</FileItem.Description>
            </FileItem>
          ))}
          {uploads.map((upload) => (
            <FileItem key={upload.id} isLoading={upload.state === "uploading"} error={upload.state === "error" ? upload.error : undefined}>
              <FileItem.Thumbnail name={upload.name} mimeType={upload.mime} />
              <FileItem.Title>{upload.name}</FileItem.Title>
              <FileItem.Description>{sizeLabel(upload.size)}</FileItem.Description>
            </FileItem>
          ))}
        </div>
      ) : null}
      {extra}
    </section>
  );
}

/** Step: files the site cannot give us. Everything is optional. */
export function AssetsStep({ kit, onChange, onBack, onNext }: { kit: BrandKit; onChange: (update: (kit: BrandKit) => BrandKit) => void; onBack: () => void; onNext: () => void }) {
  const business = kit.business;
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [manualState, setManualState] = useState<"idle" | "reading" | "error">("idle");
  const [manualError, setManualError] = useState<string | null>(null);
  const [figma, setFigma] = useState("");
  const [figmaError, setFigmaError] = useState<string | null>(null);

  async function readManual(asset: BrandAsset) {
    setManualState("reading");
    setManualError(null);
    try {
      const response = await fetch("/api/brand/assets/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: asset.key, name: asset.name }),
      });
      const payload = (await response.json().catch(() => ({}))) as { manual?: BusinessProfile["manual"]; error?: string };
      if (!payload.manual) throw new Error(payload.error || "The manual could not be read.");
      onChange((current) => ({ ...current, business: { ...current.business, manual: payload.manual ?? null } }));
      setManualState("idle");
    } catch (caught) {
      setManualState("error");
      setManualError(caught instanceof Error ? caught.message : "The manual could not be read.");
    }
  }

  async function addFiles(kind: BrandAssetKind, files: File[]) {
    for (const file of files) {
      const id = `${kind}-${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`;
      setUploads((current) => [...current, { id, kind, name: file.name, mime: file.type, size: file.size, state: "uploading" }]);
      try {
        const asset = await uploadOne(file, kind);
        setUploads((current) => current.filter((item) => item.id !== id));
        onChange((current) => ({ ...current, business: { ...current.business, assets: [...current.business.assets.filter((item) => kind !== "manual" || item.kind !== "manual"), asset] } }));
        if (kind === "manual") void readManual(asset);
      } catch (caught) {
        setUploads((current) => current.map((item) => (item.id === id ? { ...item, state: "error", error: caught instanceof Error ? caught.message : "Upload failed." } : item)));
      }
    }
  }

  function remove(key: string) {
    onChange((current) => ({
      ...current,
      business: {
        ...current.business,
        assets: current.business.assets.filter((item) => item.key !== key),
        manual: current.business.manual?.key === key ? null : current.business.manual,
      },
    }));
  }

  function addFigma() {
    const link = figma.trim();
    if (!/^https:\/\/(www\.)?figma\.com\//.test(link)) {
      setFigmaError("Paste a figma.com link.");
      return;
    }
    setFigmaError(null);
    setFigma("");
    onChange((current) => current.business.figmaLinks.includes(link)
      ? current
      : { ...current, figmaUrl: current.figmaUrl || link, business: { ...current.business, figmaLinks: [...current.business.figmaLinks, link].slice(0, 6) } });
  }

  const manual = business.manual;
  const busy = uploads.some((item) => item.state === "uploading") || manualState === "reading";
  const count = business.assets.length + business.figmaLinks.length;
  return (
    <div className="flex flex-col">
      <Heading title="Give us what the site doesn't show" body="All optional, and all of it makes the ads more like yours. You can add more later in the brand kit." />
      {FILE_GROUPS.map((group) => (
        <FileGroup
          key={group.kind}
          group={group}
          assets={business.assets.filter((item) => item.kind === group.kind)}
          uploads={uploads.filter((item) => item.kind === group.kind)}
          onFiles={(files) => void addFiles(group.kind, files)}
          onRemove={remove}
          extra={group.kind === "manual" ? (
            <>
              {manualState === "reading" ? <p className="typography-body-sm mt-ws-7 text-ws-static-subtle" aria-live="polite">Reading the manual. This can take half a minute.</p> : null}
              {manualState === "error" && manualError ? <InlineAlert className="mt-ws-7" status="info" persistent message={`${manualError} The file is kept.`} /> : null}
              {manual && business.assets.some((item) => item.key === manual.key) ? <ManualSummary manual={manual} /> : null}
            </>
          ) : null}
        />
      ))}

      <section className="mt-ws-14">
        <h2 className="typography-title-sm">Figma</h2>
        <p className="typography-body-sm mt-ws-3 text-ws-static-subtle">A link to your brand file, a design system or ads you made in Figma.</p>
        <form className="mt-ws-7 flex gap-ws-5" onSubmit={(event) => { event.preventDefault(); addFigma(); }}>
          <FormField label="Figma link" htmlFor="figma-link" errorText={figmaError ?? undefined} className="min-w-0 flex-1">
            <TextInput id="figma-link" variant={figmaError ? "danger" : "primary"} placeholder="https://www.figma.com/design/…" value={figma} onChange={(event) => setFigma(event.target.value)} />
          </FormField>
          <Button type="submit" preset="border" variant="secondary" className="self-end" disabled={!figma.trim()}>Add</Button>
        </form>
        {business.figmaLinks.length ? (
          <div className="mt-ws-7 flex flex-wrap gap-ws-5" role="list" aria-label="Figma links">
            {business.figmaLinks.map((link) => (
              <Chip key={link} size="sm" role="listitem">
                <Chip.Label className="max-w-[320px] truncate">{link.replace(/^https:\/\/(www\.)?figma\.com\//, "figma.com/")}</Chip.Label>
                <Chip.IconButton icon={CloseIcon} aria-label="Remove this Figma link" onClick={() => onChange((current) => ({ ...current, business: { ...current.business, figmaLinks: current.business.figmaLinks.filter((item) => item !== link) } }))} />
              </Chip>
            ))}
          </div>
        ) : null}
      </section>

      <Footer onBack={onBack} onNext={onNext} nextLabel={count ? "Continue" : "Skip for now"} nextDisabled={busy} aside={busy ? <span className="typography-body-sm text-ws-static-subtle">Wait for the uploads to finish</span> : null} />
    </div>
  );
}

function ManualSummary({ manual }: { manual: NonNullable<BusinessProfile["manual"]> }) {
  return (
    <div className="mt-ws-7 rounded-ws-container-md border border-ws-static-subtle bg-ws-static-container p-ws-9">
      <p className="typography-label-md">What the manual says</p>
      {manual.summary ? <p className="typography-body-sm mt-ws-5">{manual.summary}</p> : null}
      {manual.voice ? <p className="typography-body-sm mt-ws-5 text-ws-static-subtle">Voice: {manual.voice}</p> : null}
      {manual.dos.length || manual.donts.length ? (
        <div className="mt-ws-7 grid gap-ws-7 sm:grid-cols-2">
          <RuleList title="Do" items={manual.dos} />
          <RuleList title="Don't" items={manual.donts} />
        </div>
      ) : null}
      {manual.colors.length || manual.fonts.length ? (
        <p className="typography-body-sm mt-ws-7 text-ws-static-subtle">{[...manual.colors, ...manual.fonts].join(" · ")}</p>
      ) : null}
    </div>
  );
}

function RuleList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="typography-label-sm text-ws-static-subtle">{title}</p>
      <ul className="typography-body-sm mt-ws-3 grid list-disc gap-ws-3 pl-ws-9">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}

/** Step: competitors the model suggests, confirmed or turned down, plus the ones the person adds. */
export function CompetitorsStep({ kit, onChange, onBack, onNext }: { kit: BrandKit; onChange: (update: (kit: BrandKit) => BrandKit) => void; onBack: () => void; onNext: () => void }) {
  const competitors = kit.business.competitors;
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">(competitors.length ? "done" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [adding, setAdding] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current || competitors.length) return;
    asked.current = true;
    setState("loading");
    void (async () => {
      try {
        const response = await fetch("/api/generate/competitors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kit: { ...kit, logo: undefined, visual: undefined } }),
        });
        const payload = (await response.json().catch(() => ({}))) as { competitors?: Competitor[]; provider?: string; error?: string };
        if (!response.ok) throw new Error(payload.error || "Suggestions did not load.");
        const suggested = (payload.competitors ?? []).map((item) => ({ ...item, state: "confirmed" as const }));
        onChange((current) => ({ ...current, business: { ...current.business, competitors: [...suggested, ...current.business.competitors.filter((item) => item.origin === "added")] } }));
        if (!suggested.length) setMessage(payload.provider === "mock" ? "Suggestions need a model key on the server. Add your competitors below." : "We couldn't name competitors from the site. Add them below.");
        setState("done");
      } catch (caught) {
        setMessage(caught instanceof Error ? caught.message : "Suggestions did not load.");
        setState("error");
      }
    })();
  }, [competitors.length, kit, onChange]);

  function setOne(name: string, next: Competitor["state"]) {
    onChange((current) => ({ ...current, business: { ...current.business, competitors: current.business.competitors.map((item) => (item.name === name ? { ...item, state: next } : item)) } }));
  }

  async function add() {
    const value = typed.trim();
    if (!value) return;
    setAdding(true);
    try {
      const response = await fetch("/api/generate/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ add: value }),
      });
      const payload = (await response.json().catch(() => ({}))) as { competitor?: Competitor; error?: string };
      if (!payload.competitor) throw new Error(payload.error || "Could not add it.");
      const competitor = payload.competitor;
      onChange((current) => current.business.competitors.some((item) => item.name.toLowerCase() === competitor.name.toLowerCase())
        ? { ...current, business: { ...current.business, competitors: current.business.competitors.map((item) => (item.name.toLowerCase() === competitor.name.toLowerCase() ? { ...item, state: "confirmed" } : item)) } }
        : { ...current, business: { ...current.business, competitors: [...current.business.competitors, competitor].slice(0, 24) } });
      setTyped("");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not add it.");
    } finally {
      setAdding(false);
    }
  }

  const confirmed = competitors.filter((item) => item.state === "confirmed").length;
  return (
    <div className="flex flex-col">
      <Heading title="Are these your competitors?" body="Untick the ones that aren't. We'll show you their ads and you can make your own version of any of them." />
      {state === "loading" ? (
        <div className="mt-ws-12 grid gap-ws-5 sm:grid-cols-2" aria-busy="true" aria-label="Finding competitors">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-[84px] animate-pulse rounded-ws-container-md bg-ws-static-container" />)}
        </div>
      ) : null}
      {message ? <InlineAlert className="mt-ws-12" status="info" persistent message={message} /> : null}
      {competitors.length ? (
        <div className="mt-ws-12 grid gap-ws-5 sm:grid-cols-2" role="group" aria-label="Competitors">
          {competitors.map((item) => (
            <Tile.Checkbox
              key={item.name}
              title={item.name}
              description={[item.domain, item.reason, item.libraryAds ? `${item.libraryAds} ads in the library` : ""].filter(Boolean).join(" · ")}
              checked={item.state === "confirmed"}
              onCheckedChange={(value) => setOne(item.name, value === true ? "confirmed" : "rejected")}
            >
              <Tile.Indicator />
            </Tile.Checkbox>
          ))}
        </div>
      ) : null}
      <form className="mt-ws-12 flex max-w-md gap-ws-5" onSubmit={(event) => { event.preventDefault(); void add(); }}>
        <TextInput aria-label="Competitor name or website" placeholder="Add a competitor: name or website" value={typed} onChange={(event) => setTyped(event.target.value)} />
        <Button type="submit" preset="border" variant="secondary" disabled={!typed.trim() || adding}>{adding ? "Adding" : "Add"}</Button>
      </form>
      <Footer onBack={onBack} onNext={onNext} nextLabel={confirmed ? `Confirm ${confirmed}` : "Skip for now"} nextDisabled={state === "loading"} />
    </div>
  );
}

/** Right-hand board for the business steps: what we know so far, filling in as the person goes. */
export function ProfilePanel({ kit, business, reading }: { kit: BrandKit | null; business: BusinessProfile; reading: ReadingState }) {
  const goal = AD_GOALS.find((item) => item.id === business.goals[0]);
  const confirmed = business.competitors.filter((item) => item.state === "confirmed");
  const rows: { label: string; value: string; ready: boolean }[] = [
    { label: "Goal", value: goal ? [goal.label, ...business.goals.slice(1).map((id) => AD_GOALS.find((item) => item.id === id)?.label)].filter(Boolean).join(", ") : "Not picked", ready: Boolean(goal) },
    { label: "Platforms", value: business.platforms.join(", ") || "Not picked", ready: business.platforms.length > 0 },
    { label: "Sells to", value: business.sellsTo === "b2b" ? "Companies" : business.sellsTo === "b2c" ? "People" : business.sellsTo === "both" ? "Companies and people" : "Not picked", ready: Boolean(business.sellsTo) },
    { label: "Products", value: business.products.length ? business.products.slice(0, 3).map((item) => item.name).filter(Boolean).join(", ") + (business.products.length > 3 ? ` +${business.products.length - 3}` : "") : kit ? "None found" : "Reading", ready: business.products.length > 0 },
    { label: "Who buys", value: business.buyers.length ? business.buyers.map((item) => item.name).filter(Boolean).slice(0, 2).join("; ") : kit ? "None found" : "Reading", ready: business.buyers.length > 0 },
    { label: "Positioning", value: business.positioning || (kit ? "Not set" : "Reading"), ready: Boolean(business.positioning) },
    { label: "Customers", value: business.customers.length ? business.customers.slice(0, 4).join(", ") + (business.customers.length > 4 ? ` +${business.customers.length - 4}` : "") : kit ? "None found" : "Reading", ready: business.customers.length > 0 },
    { label: "Files", value: business.assets.length || business.figmaLinks.length ? `${business.assets.length} ${business.assets.length === 1 ? "file" : "files"}${business.figmaLinks.length ? `, ${business.figmaLinks.length} Figma` : ""}` : "None yet", ready: business.assets.length + business.figmaLinks.length > 0 },
    { label: "Competitors", value: confirmed.length ? confirmed.slice(0, 4).map((item) => item.name).join(", ") + (confirmed.length > 4 ? ` +${confirmed.length - 4}` : "") : "Not confirmed", ready: confirmed.length > 0 },
  ];
  return (
    <div className="flex flex-col gap-ws-7 self-start rounded-ws-container-lg bg-ws-static-container p-ws-9 lg:sticky lg:top-ws-9">
      <div className="flex items-center justify-between gap-ws-5 px-ws-3">
        <span className="typography-title-sm">{kit?.name || reading.host || "Your business"}</span>
        <StatusBadge size="sm" color={reading.error ? "negative" : kit ? "positive" : "info"}>{reading.error ? "Reading stopped" : kit ? "Read" : "Reading"}</StatusBadge>
      </div>
      {business.summary ? <p className="typography-body-sm px-ws-3 text-ws-static-subtle">{business.summary}</p> : null}
      <dl className="grid gap-ws-3">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-ws-9 rounded-ws-container-sm bg-ws-static-background px-ws-9 py-ws-7">
            <dt className="typography-label-sm shrink-0 text-ws-static-subtle">{row.label}</dt>
            <dd className={`typography-body-sm min-w-0 truncate text-right ${row.ready ? "text-ws-static-strong" : "text-ws-static-subtle"}`}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
