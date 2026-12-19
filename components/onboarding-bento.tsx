"use client";

import { useState, type ReactNode } from "react";
import { Button, Card, Chip, FormField, IconButton, InlineAlert, Sidepanel, TextInput, Textarea, Tile } from "@wideset/react";
import { Add01Icon, Cancel01Icon, Delete02Icon, PencilEdit02Icon, Tick02Icon, Upload04Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { Footer, Heading, ListEditor, TextBlock, type ReadingState } from "@/components/onboarding-business";
import { OnboardingSplit } from "@/components/onboarding-stage";
import { AD_GOALS, emptyLogo, emptyVisual, type BrandKit, type BusinessProfile, type KitButton, type KitColor, type KitFont, type KitLogo, type VisualStyle } from "@/lib/generate/types";

/** What the crawl streams before the whole kit is ready: the look arrives first. */
export type Found = {
  name?: string;
  logo?: KitLogo;
  colors?: KitColor[];
  fonts?: KitFont[];
  buttons?: KitButton[];
  visual?: VisualStyle;
};

type Panel = "brand" | "colors" | "type" | "buttons" | "buyers" | "products" | "positioning" | "visual";

const EditIcon = hi(PencilEdit02Icon);
const AddIcon = hi(Add01Icon);
const RemoveIcon = hi(Delete02Icon);
const CloseIcon = hi(Cancel01Icon);
const UploadIcon = hi(Upload04Icon);

const SELLS_LABEL: Record<string, string> = { b2b: "Businesses", b2c: "People", both: "Businesses and people" };
const VISUAL_KINDS: { value: VisualStyle["kind"]; title: string; description: string }[] = [
  { value: "product-ui", title: "Product UI", description: "Screens of the product" },
  { value: "photography", title: "Photography", description: "Real people and places" },
  { value: "illustration", title: "Illustration", description: "Drawn shapes and scenes" },
  { value: "3d", title: "3D", description: "Rendered objects" },
  { value: "mixed", title: "Mixed", description: "A bit of everything" },
];

/** Black or white, whichever reads on this color. */
function inkOn(hex: string): string {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((char) => char + char).join("") : value.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16) / 255);
  if ([r, g, b].some((channel) => Number.isNaN(channel))) return "#111111";
  const lin = (channel: number) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.4 ? "#111111" : "#ffffff";
}

function isHex(value: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());
}

function hostOf(url: string): string {
  return url.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
}

const USAGE_LABEL: Record<KitColor["usage"], string> = { page: "Page", section: "Section", cta: "Button", secondary: "Secondary", link: "Link", highlight: "Highlight" };

function Logo({ url, name, background }: { url: string | null; name: string; background: string }) {
  const svg = url?.startsWith("data:image/svg+xml") ? decodeURIComponent(url.split(",").slice(1).join(",")) : "";
  const safe = svg.trim().startsWith("<svg") && !/<script/i.test(svg) ? svg : "";
  return (
    <div className="flex h-[88px] items-center justify-center overflow-hidden rounded-ws-container-sm px-ws-9 [&_svg]:max-h-10 [&_svg]:w-auto [&_svg]:max-w-full" style={{ background, color: inkOn(background) }}>
      {safe ? <span dangerouslySetInnerHTML={{ __html: safe }} /> : url ? <img src={url} alt={`${name} logo`} className="max-h-12 w-auto max-w-[200px] object-contain" /> : <span className="text-[22px] font-semibold tracking-[-0.03em]">{name || "Logo"}</span>}
    </div>
  );
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-ws-container-sm bg-ws-static-background motion-safe:animate-pulse ${className}`} />;
}

function Cell({ title, meta, onEdit, className = "", children }: { title: string; meta?: string; onEdit?: () => void; className?: string; children: ReactNode }) {
  return (
    <Card variant="bordered" className={`min-w-0 ${className}`}>
      <Card.Header>
        <div className="flex items-start gap-ws-7">
          <div className="min-w-0 flex-1">
            <Card.Title asChild><h2>{title}</h2></Card.Title>
            {meta ? <Card.Description className="truncate">{meta}</Card.Description> : null}
          </div>
        {onEdit ? (
          <Card.Action className="shrink-0">
            <Button type="button" preset="ghost" variant="secondary" size="sm" onClick={onEdit} aria-label={`Edit ${title.toLowerCase()}`}>
              <Button.Icon icon={EditIcon} />
              Edit
            </Button>
          </Card.Action>
        ) : null}
        </div>
      </Card.Header>
      <Card.Content>{children}</Card.Content>
    </Card>
  );
}

function Waiting({ label }: { label: string }) {
  return (
    <div className="grid gap-ws-5">
      <Skeleton className="h-ws-14" />
      <Skeleton className="h-ws-12 w-2/3" />
      <p className="typography-body-sm text-ws-static-subtle">{label}</p>
    </div>
  );
}

function fontLinks(fonts: KitFont[]) {
  return fonts.filter((font) => font.cssUrl).map((font) => <link key={font.cssUrl} rel="stylesheet" href={font.cssUrl ?? undefined} />);
}

function buttonStyle(button: KitButton) {
  return {
    borderRadius: button.shape === "pill" ? 999 : button.shape === "square" ? 0 : Math.max(4, Math.min(16, button.radiusPx || 8)),
    background: button.treatment === "fill" ? (button.fill || "#111111") : "transparent",
    color: button.text,
    border: button.treatment === "outline" ? `1.5px solid ${button.border || button.text}` : "1.5px solid transparent",
    textTransform: button.casing === "upper" ? ("uppercase" as const) : undefined,
  };
}

function BrandButton({ button, label, font }: { button: KitButton; label: string; font: string }) {
  return <span className="inline-flex h-10 items-center px-[18px] text-[14px] font-medium whitespace-nowrap" style={{ ...buttonStyle(button), fontFamily: font || undefined }}>{label}</span>;
}

/** The two buttons the ads use. Made up from the palette when the site gave none. */
function buttonsOf(kit: { buttons: KitButton[]; colors: KitColor[] }): KitButton[] {
  const cta = kit.colors.find((color) => color.usage === "cta")?.hex || kit.colors.find((color) => color.role === "accent")?.hex || "#111111";
  const page = kit.colors.find((color) => color.role === "background")?.hex || "#ffffff";
  const primary = kit.buttons.find((button) => button.role === "primary") ?? { role: "primary", shape: "rounded", radiusPx: 8, treatment: "fill", fill: cta, text: inkOn(cta), border: null, padding: "10px 18px", casing: "as-typed", hasIcon: false };
  const secondary = kit.buttons.find((button) => button.role === "secondary") ?? { ...primary, role: "secondary", treatment: "outline", fill: null, text: inkOn(page), border: inkOn(page) };
  return [primary, secondary];
}

function Donut({ shares, colors }: { shares: number[]; colors: string[] }) {
  const total = shares.reduce((sum, share) => sum + share, 0) || 1;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <svg viewBox="0 0 100 100" className="size-[120px] shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="14" className="stroke-current text-ws-static-subtle opacity-20" />
      {shares.map((share, index) => {
        const length = (share / total) * circumference;
        const dash = `${Math.max(0, length - 1.5)} ${circumference}`;
        const node = <circle key={index} cx="50" cy="50" r={radius} fill="none" strokeWidth="14" stroke={colors[index % colors.length]} strokeDasharray={dash} strokeDashoffset={-offset} />;
        offset += length;
        return node;
      })}
    </svg>
  );
}

const WEIGHT_NAME: Record<number, string> = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra Bold", 900: "Black" };
const GOAL_LABEL = Object.fromEntries(AD_GOALS.map((goal) => [goal.id, goal.label])) as Record<string, string>;
const SELLS_SHORT: Record<string, string> = { b2b: "Companies", b2c: "People", both: "Companies and people" };

/** What the person told us, as quiet rows. Shared by the brand step and the last screen. */
export function AnswerRows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="rounded-ws-container-md border border-ws-static-subtle px-ws-9">
      {rows.map(([term, value]) => (
        <div key={term} className="typography-body-sm flex items-baseline justify-between gap-ws-9 border-b border-ws-static-subtle py-ws-7 last:border-b-0">
          <dt className="text-ws-static-subtle">{term}</dt>
          <dd className="truncate text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function answerRows(business: BusinessProfile): [string, string][] {
  return [
    ["Goal", business.goals.map((goal) => GOAL_LABEL[goal] ?? goal).join(", ") || "Not set"],
    ["Platforms", business.platforms.join(" and ") || "Not set"],
    ["Sells to", business.sellsTo ? SELLS_SHORT[business.sellsTo] : "Not set"],
  ];
}

const READ_STEPS = ["Logo and colors", "Fonts and buttons", "What you sell", "Who buys it", "Positioning"] as const;

/** Step: the brand as read. Left says where the reading is, or what you told us; right is the kit card, editable in place. */
export function BrandBento({ kit, found, reading, website, business, progress, onChange, onBack, onNext, onRetry }: {
  kit: BrandKit | null;
  found: Found;
  reading: ReadingState;
  website: string;
  business: BusinessProfile;
  progress?: ReactNode;
  onChange: (kit: BrandKit) => void;
  onBack: () => void;
  onNext: () => void;
  onRetry: () => void;
}) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const failed = !kit && Boolean(reading.error) && !reading.busy;
  const name = kit?.name || found.name || reading.host || "your brand";
  const done = [Boolean(found.colors || found.logo || kit), Boolean(found.fonts || kit), Boolean(kit), Boolean(kit), Boolean(kit)];
  const current = done.findIndex((item) => !item);
  const card = <BrandCard kit={kit} found={found} website={website} onEdit={kit ? setPanel : undefined} />;

  return (
    <OnboardingSplit panel={card} interactive={Boolean(kit)}>
      {progress}
      <Heading
        title={failed ? "We could not read the site" : kit ? `Here's ${name}, as we read it` : `Reading ${reading.host || "your site"}`}
        body={failed ? "Try the address again, or another page of the site." : kit ? "Check the brand on the right. Fix anything that's off, every ad uses it." : "About a minute. You can watch your brand fill in."}
      />
      {failed ? <InlineAlert className="mt-ws-12" status="error" persistent message={reading.error ?? "Could not read the site."} /> : null}
      {!kit && !failed ? (
        <ol className="mt-ws-12 grid gap-ws-3" aria-live="polite">
          {READ_STEPS.map((label, index) => {
            const state = done[index] ? "done" : index === current ? "now" : "later";
            return (
              <li key={label} className={`typography-body-sm flex h-ws-14 items-center gap-ws-7 rounded-ws-control-md px-ws-5 ${state === "now" ? "bg-ws-static-background" : ""} ${state === "later" ? "text-ws-static-subtle" : ""}`}>
                <span aria-hidden="true" className={`grid size-[18px] shrink-0 place-items-center rounded-full ${state === "done" ? "bg-ws-dynamic-primary-default text-ws-dynamic-on-primary-default" : "border border-ws-static-subtle"}`}>
                  {state === "done" ? <Hi icon={Tick02Icon} size={11} /> : state === "now" ? <span className="size-[6px] rounded-full bg-ws-dynamic-primary-default motion-safe:animate-pulse" /> : null}
                </span>
                <span className="flex-1">{label}<span className="sr-only">{state === "done" ? ", done" : state === "now" ? ", reading" : ""}</span></span>
                {state === "now" ? <span className="text-ws-static-subtle">{reading.stage || "Reading"}</span> : null}
              </li>
            );
          })}
        </ol>
      ) : null}
      {kit ? <div className="mt-ws-12"><AnswerRows rows={answerRows(business)} /></div> : null}
      {kit ? <div className="mt-ws-12 lg:hidden">{card}</div> : null}
      <Footer
        onBack={onBack}
        onNext={failed ? onRetry : onNext}
        nextLabel={failed ? "Try another site" : kit ? "Looks right" : "Continue"}
        nextDisabled={!kit && !failed}
      />
      {kit ? <EditPanel panel={panel} kit={kit} onChange={onChange} onClose={() => setPanel(null)} /> : null}
    </OnboardingSplit>
  );
}

/** One cell of the brand card: a small label, its content, and Edit that shows on hover or focus. */
function KitCell({ label, onEdit, className = "", children }: { label: string; onEdit?: () => void; className?: string; children: ReactNode }) {
  return (
    <div className={`group/cell relative min-w-0 p-ws-9 ${className}`}>
      <div className="flex h-ws-9 items-center justify-between gap-ws-5">
        <p className="onboarding-ink-muted text-[12px] leading-[16px]">{label}</p>
        {onEdit ? (
          <Button type="button" size="xs" preset="ghost" variant="secondary" className="opacity-0 transition-opacity group-hover/cell:opacity-100 focus-visible:opacity-100" onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`}>
            <Button.Icon icon={EditIcon} />
            Edit
          </Button>
        ) : null}
      </div>
      <div className="mt-ws-5">{children}</div>
    </div>
  );
}

function Line({ width }: { width: string }) {
  return <span className="onboarding-shimmer block h-2 rounded-full" style={{ width }} />;
}

/** The brand kit as one card. Fills in as the reading streams, shimmer where nothing is known yet. */
export function BrandCard({ kit, found, website, onEdit }: { kit: BrandKit | null; found: Found; website: string; onEdit?: (panel: Panel) => void }) {
  const colors = kit?.colors ?? found.colors ?? [];
  const fonts = kit?.fonts ?? found.fonts ?? [];
  const logo = kit?.logo ?? found.logo ?? null;
  const name = kit?.name || found.name || "";
  const display = fonts.find((font) => font.role === "display") ?? fonts[0];
  const text = fonts.find((font) => font.role === "text") ?? display;
  const looked = Boolean(kit || found.colors || found.fonts);
  const pairs = buttonsOf({ buttons: kit?.buttons ?? found.buttons ?? [], colors });
  const business = kit?.business ?? null;
  const edit = (id: Panel) => (onEdit ? () => onEdit(id) : undefined);
  const logoUrl = logo?.icon || logo?.primary || null;
  const host = hostOf(kit?.website || website);
  return (
    <div className="onboarding-card w-full max-w-[560px] overflow-hidden rounded-[16px] text-left text-ws-static-strong">
      {fontLinks(fonts)}
      <div className="grid grid-cols-2 [&>*]:border-[#eef1f6] [&>*:nth-child(odd)]:border-r [&>*]:border-b">
        <KitCell label="Logo" onEdit={edit("brand")}>
          {name || logoUrl ? (
            <div className="flex h-ws-14 items-center gap-ws-5">
              {logoUrl ? <img src={logoUrl} alt="" className="max-h-7 w-auto max-w-[44px] object-contain" /> : null}
              <span className="truncate text-[18px] leading-[24px] font-medium tracking-[-0.02em]">{name}</span>
            </div>
          ) : <div className="flex h-ws-14 items-center"><span className="onboarding-shimmer block h-5 w-[120px] rounded-full" /></div>}
          <p className="onboarding-ink-muted mt-ws-3 truncate text-[11px] leading-[14px]">{host ? `From ${host}` : <Line width="80px" />}</p>
        </KitCell>
        <KitCell label="Colors" onEdit={edit("colors")}>
          <div className="flex gap-ws-5">
            {(colors.length ? colors.slice(0, 4) : [null, null, null, null]).map((color, index) => (
              <div key={index} className="grid min-w-0 justify-items-center gap-ws-3">
                {color ? <span className="onboarding-swatch block size-10 rounded-full" style={{ background: color.hex }} /> : <span className="onboarding-shimmer block size-10 rounded-full" />}
                <span className="onboarding-ink-muted font-mono text-[9px] leading-[12px]">{color ? color.hex.toUpperCase() : "\u00a0"}</span>
              </div>
            ))}
          </div>
        </KitCell>
        <KitCell label="Type" onEdit={edit("type")}>
          <div className="grid grid-cols-2 gap-ws-7">
            {[["Headline", display], ["Body", text]].map(([role, font]) => {
              const value = font as KitFont | undefined;
              return (
                <div key={role as string} className="min-w-0">
                  <p className={`text-[28px] leading-[32px] tracking-[-0.02em] ${value ? "" : "onboarding-shimmer-text"}`} style={{ fontFamily: value?.family || undefined, fontWeight: value?.weight || 500 }}>Aa</p>
                  <p className="mt-ws-3 text-[11px] leading-[14px] font-medium">{role as string}</p>
                  <p className="onboarding-ink-muted truncate text-[11px] leading-[14px]">{value ? `${value.family} · ${WEIGHT_NAME[Math.round((value.weight || 400) / 100) * 100] ?? value.weight}` : "\u00a0"}</p>
                </div>
              );
            })}
          </div>
        </KitCell>
        <KitCell label="Buttons" onEdit={edit("buttons")}>
          {looked ? (
            <div className="flex flex-wrap items-center gap-ws-5 [&>span]:h-8 [&>span]:px-ws-7 [&>span]:text-[12px]">
              <BrandButton button={pairs[0]} label={kit?.ctas[0] || "Get started"} font={text?.family || ""} />
              <BrandButton button={pairs[1]} label="Learn more" font={text?.family || ""} />
            </div>
          ) : <div className="flex gap-ws-5"><span className="onboarding-shimmer block h-8 w-[88px] rounded-full" /><span className="onboarding-shimmer block h-8 w-[88px] rounded-full" /></div>}
        </KitCell>
        <KitCell label="Who buys" onEdit={edit("buyers")}>
          {business ? (
            business.buyers.length ? (
              <ul className="grid gap-ws-3">
                {business.buyers.slice(0, 3).map((buyer, index) => (
                  <li key={`${buyer.name}-${index}`} className="flex items-center gap-ws-5 text-[12px] leading-[16px]">
                    <Hi icon={UserIcon} size={12} className="onboarding-ink-muted shrink-0" />
                    <span className="truncate">{buyer.name}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="onboarding-ink-muted text-[12px] leading-[16px]">Nothing found. Add them with Edit.</p>
          ) : <div className="grid gap-ws-5"><Line width="90%" /><Line width="70%" /><Line width="80%" /></div>}
        </KitCell>
        <KitCell label="What you sell" onEdit={edit("products")}>
          {business ? (
            business.products.length ? (
              <ul className="grid gap-ws-5">
                {business.products.slice(0, 2).map((product, index) => (
                  <li key={`${product.name}-${index}`} className="min-w-0">
                    <p className="truncate text-[12px] leading-[16px] font-medium">{product.name}</p>
                    {product.detail ? <p className="onboarding-ink-muted truncate text-[11px] leading-[14px]">{product.detail}</p> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="onboarding-ink-muted text-[12px] leading-[16px]">Nothing found. Add it with Edit.</p>
          ) : <div className="grid gap-ws-5"><Line width="90%" /><Line width="70%" /><Line width="80%" /></div>}
        </KitCell>
        <KitCell label="Positioning" onEdit={edit("positioning")} className="col-span-2 !border-r-0">
          {business ? (
            <p className="line-clamp-2 text-[14px] leading-[20px] font-medium tracking-[-0.01em]">{business.positioning || kit?.tagline || "Say how you differ with Edit."}</p>
          ) : <div className="grid gap-ws-5"><Line width="85%" /><Line width="55%" /></div>}
        </KitCell>
        <KitCell label="Voice" onEdit={edit("positioning")} className="!border-b-0">
          {kit ? <p className="line-clamp-3 text-[12px] leading-[16px]">{kit.voice || "Not set"}</p> : <div className="grid gap-ws-5"><Line width="90%" /><Line width="65%" /></div>}
        </KitCell>
        <KitCell label="Proof" onEdit={edit("positioning")} className="!border-b-0">
          {kit ? (
            kit.proof.length ? <ul className="grid gap-[2px] text-[12px] leading-[16px]">{kit.proof.slice(0, 3).map((line) => <li key={line} className="truncate">{line}</li>)}</ul> : <p className="onboarding-ink-muted text-[12px] leading-[16px]">Not set</p>
          ) : <div className="grid gap-ws-5"><Line width="80%" /><Line width="60%" /><Line width="70%" /></div>}
        </KitCell>
      </div>
    </div>
  );
}

const PANEL_TITLE: Record<Panel, string> = {
  brand: "Brand",
  colors: "Colors",
  type: "Type",
  buttons: "Buttons",
  buyers: "Who buys",
  products: "What you sell",
  positioning: "Positioning",
  visual: "Look of the images",
};

function EditPanel({ panel, kit, onChange, onClose }: { panel: Panel | null; kit: BrandKit; onChange: (kit: BrandKit) => void; onClose: () => void }) {
  return (
    <Sidepanel open={panel !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Sidepanel.Panel side="right" size="md">
        <Sidepanel.Header divider>
          <Sidepanel.Title>{panel ? PANEL_TITLE[panel] : ""}</Sidepanel.Title>
          <Sidepanel.Description>Changes save as you type.</Sidepanel.Description>
        </Sidepanel.Header>
        <Sidepanel.Content className="[&>section:first-child]:mt-0 [&>div:first-child]:mt-0">
          {panel === "brand" ? <BrandEditor kit={kit} onChange={onChange} /> : null}
          {panel === "colors" ? <ColorsEditor kit={kit} onChange={onChange} /> : null}
          {panel === "type" ? <TypeEditor kit={kit} onChange={onChange} /> : null}
          {panel === "buttons" ? <ButtonsEditor kit={kit} onChange={onChange} /> : null}
          {panel === "buyers" ? <BuyersEditor kit={kit} onChange={onChange} /> : null}
          {panel === "products" ? <ProductsEditor kit={kit} onChange={onChange} /> : null}
          {panel === "positioning" ? <PositioningEditor kit={kit} onChange={onChange} /> : null}
          {panel === "visual" ? <VisualEditor kit={kit} onChange={onChange} /> : null}
        </Sidepanel.Content>
        <Sidepanel.Footer divider>
          <Button type="button" className="ml-auto" onClick={onClose}>Done</Button>
        </Sidepanel.Footer>
      </Sidepanel.Panel>
    </Sidepanel>
  );
}

type EditorProps = { kit: BrandKit; onChange: (kit: BrandKit) => void };

function setBusiness(kit: BrandKit, onChange: (kit: BrandKit) => void, patch: Partial<BusinessProfile>) {
  onChange({ ...kit, business: { ...kit.business, ...patch } });
}

function BrandEditor({ kit, onChange }: EditorProps) {
  const [customer, setCustomer] = useState("");
  const business = kit.business;
  const page = kit.colors.find((color) => color.role === "background")?.hex || "#ffffff";
  return (
    <div className="grid gap-ws-12">
      <div>
        <Logo url={kit.logo.primary || kit.logo.icon} name={kit.name} background={page} />
        <Button type="button" preset="border" variant="secondary" size="sm" className="mt-ws-7" onClick={() => (document.getElementById("logo-file") as HTMLInputElement | null)?.click()}>
          <Button.Icon icon={UploadIcon} />
          Upload another logo
        </Button>
        <input id="logo-file" aria-label="Upload a logo" type="file" accept="image/*,.svg" className="sr-only" onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => { if (typeof reader.result === "string") onChange({ ...kit, logo: { ...(kit.logo || emptyLogo()), primary: reader.result } }); };
          reader.readAsDataURL(file);
        }} />
      </div>
      <FormField label="Name" htmlFor="brand-name">
        <TextInput id="brand-name" value={kit.name} onChange={(event) => onChange({ ...kit, name: event.target.value })} />
      </FormField>
      <FormField label="What you do" htmlFor="brand-summary" helperText="One or two sentences.">
        <Textarea id="brand-summary" rows={3} value={business.summary} onChange={(event) => setBusiness(kit, onChange, { summary: event.target.value })} />
      </FormField>
      <section>
        <h3 className="typography-label-md" id="customers-label">Customers you can name</h3>
        <p className="typography-body-sm mt-ws-3 text-ws-static-subtle">Names an ad may show as social proof.</p>
        {business.customers.length ? (
          <div className="mt-ws-7 flex flex-wrap gap-ws-5" aria-labelledby="customers-label" role="list">
            {business.customers.map((item) => (
              <Chip key={item} size="sm" role="listitem">
                <Chip.Label>{item}</Chip.Label>
                <Chip.IconButton icon={CloseIcon} aria-label={`Remove ${item}`} onClick={() => setBusiness(kit, onChange, { customers: business.customers.filter((entry) => entry !== item) })} />
              </Chip>
            ))}
          </div>
        ) : null}
        <form className="mt-ws-7 flex gap-ws-5" onSubmit={(event) => {
          event.preventDefault();
          const value = customer.trim();
          if (value && !business.customers.includes(value)) setBusiness(kit, onChange, { customers: [...business.customers, value].slice(0, 16) });
          setCustomer("");
        }}>
          <TextInput aria-label="Customer name" placeholder="Add a customer" size="sm" value={customer} onChange={(event) => setCustomer(event.target.value)} />
          <Button type="submit" preset="border" variant="secondary" size="sm" disabled={!customer.trim()}>Add</Button>
        </form>
      </section>
    </div>
  );
}

const COLOR_USAGES: KitColor["usage"][] = ["page", "cta", "secondary", "link", "section", "highlight"];

function ColorsEditor({ kit, onChange }: EditorProps) {
  function update(index: number, patch: Partial<KitColor>) {
    onChange({ ...kit, colors: kit.colors.map((color, at) => (at === index ? { ...color, ...patch } : color)) });
  }
  function add() {
    const used = new Set(kit.colors.map((color) => color.usage));
    const usage = COLOR_USAGES.find((item) => !used.has(item)) ?? "highlight";
    const background = usage === "page" || usage === "section";
    onChange({ ...kit, colors: [...kit.colors, { hex: background ? "#ffffff" : "#111111", role: background ? "background" : "accent", surface: background ? "light" : null, textOn: background ? "#111111" : null, usage }] });
  }
  return (
    <div className="grid gap-ws-9">
      {kit.colors.map((color, index) => {
        const valid = isHex(color.hex);
        return (
          <div key={index} className="flex items-end gap-ws-7">
            <label className="relative size-10 shrink-0 cursor-pointer overflow-hidden rounded-ws-container-sm shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)]" style={{ background: valid ? color.hex : "transparent" }}>
              <span className="sr-only">Pick the {USAGE_LABEL[color.usage].toLowerCase()} color</span>
              <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={valid && color.hex.length === 7 ? color.hex : "#000000"} onChange={(event) => update(index, { hex: event.target.value })} />
            </label>
            <FormField label={USAGE_LABEL[color.usage]} htmlFor={`color-${index}`} errorText={valid ? undefined : "Use a hex code like #5B4CF5"} className="min-w-0 flex-1">
              <TextInput id={`color-${index}`} variant={valid ? "primary" : "danger"} value={color.hex} onChange={(event) => update(index, { hex: event.target.value.trim() })} />
            </FormField>
            <IconButton icon={RemoveIcon} aria-label={`Remove the ${USAGE_LABEL[color.usage].toLowerCase()} color`} variant="secondary" preset="ghost" size="sm" className="mb-ws-3" onClick={() => onChange({ ...kit, colors: kit.colors.filter((_, at) => at !== index) })} />
          </div>
        );
      })}
      <Button type="button" preset="ghost" variant="secondary" size="sm" className="justify-self-start" onClick={add}>
        <Button.Icon icon={AddIcon} />
        Add a color
      </Button>
    </div>
  );
}

function TypeEditor({ kit, onChange }: EditorProps) {
  function ensure(role: KitFont["role"]): KitFont {
    return kit.fonts.find((font) => font.role === role) ?? { role, family: "", weight: role === "display" ? 560 : 400, sizePx: null, letterSpacing: null, source: "system", cssUrl: null };
  }
  function update(role: KitFont["role"], family: string) {
    const exists = kit.fonts.some((font) => font.role === role);
    onChange({ ...kit, fonts: exists ? kit.fonts.map((font) => (font.role === role ? { ...font, family } : font)) : [...kit.fonts, { ...ensure(role), family }] });
  }
  return (
    <div className="grid gap-ws-12">
      {fontLinks(kit.fonts)}
      {(["display", "text"] as const).map((role) => {
        const font = ensure(role);
        return (
          <div key={role}>
            <FormField label={role === "display" ? "Headlines" : "Body text"} htmlFor={`font-${role}`}>
              <TextInput id={`font-${role}`} placeholder={role === "display" ? "e.g. Inter Display" : "e.g. Inter"} value={font.family} onChange={(event) => update(role, event.target.value)} />
            </FormField>
            <p className="mt-ws-7 truncate" style={{ fontFamily: font.family || undefined, fontWeight: font.weight, fontSize: role === "display" ? 28 : 16, lineHeight: 1.2 }}>{role === "display" ? "The quick brown fox" : "The quick brown fox jumps over the lazy dog."}</p>
          </div>
        );
      })}
    </div>
  );
}

const SHAPES: { value: KitButton["shape"]; title: string; radius: number }[] = [
  { value: "pill", title: "Round", radius: 999 },
  { value: "rounded", title: "Soft", radius: 8 },
  { value: "square", title: "Sharp", radius: 0 },
];

/** Buttons are picked by eye: a shape and a color from the palette. No numbers to type. */
function ButtonsEditor({ kit, onChange }: EditorProps) {
  const pairs = buttonsOf(kit);
  const page = kit.colors.find((color) => color.role === "background")?.hex || "#ffffff";
  const font = kit.fonts.find((item) => item.role === "text")?.family || "";
  const palette = Array.from(new Set(kit.colors.map((color) => color.hex.toLowerCase()).filter(isHex)));
  function update(role: KitButton["role"], patch: Partial<KitButton>) {
    const next = pairs.map((button) => (button.role === role ? { ...button, ...patch } : button));
    onChange({ ...kit, buttons: next });
  }
  return (
    <div className="grid gap-ws-14">
      {pairs.map((button) => {
        const label = button.role === "primary" ? kit.ctas[0] || "Get started" : "Learn more";
        const color = button.treatment === "fill" ? button.fill : button.border || button.text;
        return (
          <section key={button.role}>
            <h3 className="typography-label-md">{button.role === "primary" ? "Primary button" : "Secondary button"}</h3>
            <Tile.RadioGroup aria-label={`${button.role} button shape`} className="mt-ws-7 grid grid-cols-3 gap-ws-5" value={button.shape} onValueChange={(value) => {
              const shape = SHAPES.find((item) => item.value === value) ?? SHAPES[1];
              update(button.role, { shape: shape.value, radiusPx: shape.radius });
            }}>
              {SHAPES.map((shape) => (
                <Tile.Radio key={shape.value} value={shape.value} title={shape.title} className="flex-col items-stretch">
                  <span className="flex w-full justify-center rounded-ws-container-sm px-ws-5 py-ws-9" style={{ background: page }}><BrandButton button={{ ...button, shape: shape.value, radiusPx: shape.radius }} label={label} font={font} /></span>
                </Tile.Radio>
              ))}
            </Tile.RadioGroup>
            {palette.length ? (
              <>
                <p className="typography-label-sm mt-ws-9 text-ws-static-subtle" id={`${button.role}-color`}>Color</p>
                <div className="mt-ws-5 flex flex-wrap gap-ws-5" role="radiogroup" aria-labelledby={`${button.role}-color`}>
                  {palette.map((hex) => {
                    const on = (color || "").toLowerCase() === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={hex}
                        className="size-9 rounded-full text-ws-static-strong"
                        style={{ background: hex, boxShadow: on ? "inset 0 0 0 1px rgba(0,0,0,0.12), 0 0 0 2px var(--color-ws-static-background, transparent), 0 0 0 4px currentColor" : "inset 0 0 0 1px rgba(0,0,0,0.12)" }}
                        onClick={() => update(button.role, button.treatment === "fill" ? { fill: hex, text: inkOn(hex) } : { border: hex, text: hex })}
                      />
                    );
                  })}
                </div>
              </>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function BuyersEditor({ kit, onChange }: EditorProps) {
  const business = kit.business;
  return (
    <ListEditor
      label="Buyer groups"
      items={business.buyers}
      empty="No buyer groups yet. Add the people who sign off on the purchase."
      addLabel="Add a buyer group"
      onAdd={() => setBusiness(kit, onChange, { buyers: [...business.buyers, { name: "", detail: "", share: null }] })}
      onRemove={(index) => setBusiness(kit, onChange, { buyers: business.buyers.filter((_, at) => at !== index) })}
      render={(buyer, index) => {
        const update = (patch: Partial<typeof buyer>) => setBusiness(kit, onChange, { buyers: business.buyers.map((item, at) => (at === index ? { ...item, ...patch } : item)) });
        return (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-ws-5">
              <TextInput aria-label={`Buyer group ${index + 1}`} placeholder="e.g. Heads of marketing" value={buyer.name} onChange={(event) => update({ name: event.target.value })} />
              <TextInput aria-label={`Buyer group ${index + 1} share in percent`} placeholder="%" inputMode="numeric" value={buyer.share ?? ""} onChange={(event) => {
                const share = Number.parseInt(event.target.value, 10);
                update({ share: Number.isFinite(share) ? Math.max(0, Math.min(100, share)) : null });
              }} />
            </div>
            <TextInput aria-label={`Buyer group ${index + 1} reason`} placeholder="Why they buy" value={buyer.detail} onChange={(event) => update({ detail: event.target.value })} />
          </>
        );
      }}
    />
  );
}

function ProductsEditor({ kit, onChange }: EditorProps) {
  const business = kit.business;
  return (
    <ListEditor
      label="Products"
      items={business.products}
      empty="No products were found on the site."
      addLabel="Add a product"
      onAdd={() => setBusiness(kit, onChange, { products: [...business.products, { name: "", detail: "", price: "" }] })}
      onRemove={(index) => setBusiness(kit, onChange, { products: business.products.filter((_, at) => at !== index) })}
      render={(product, index) => {
        const update = (patch: Partial<typeof product>) => setBusiness(kit, onChange, { products: business.products.map((item, at) => (at === index ? { ...item, ...patch } : item)) });
        return (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-ws-5">
              <TextInput aria-label={`Product ${index + 1} name`} placeholder="Product" value={product.name} onChange={(event) => update({ name: event.target.value })} />
              <TextInput aria-label={`Product ${index + 1} price`} placeholder="Price" value={product.price} onChange={(event) => update({ price: event.target.value })} />
            </div>
            <TextInput aria-label={`Product ${index + 1} description`} placeholder="What it does, in one line" value={product.detail} onChange={(event) => update({ detail: event.target.value })} />
          </>
        );
      }}
    />
  );
}

function PositioningEditor({ kit, onChange }: EditorProps) {
  const business = kit.business;
  return (
    <div className="[&>*:first-child]:mt-0">
      <TextBlock id="biz-positioning" label="Positioning" helper="How you place yourself against the alternatives." value={business.positioning} onChange={(positioning) => setBusiness(kit, onChange, { positioning })} />
      <TextBlock id="biz-edge" label="What only you do" value={business.edge} onChange={(edge) => setBusiness(kit, onChange, { edge })} />
      <TextBlock id="biz-problem" label="The problem you solve" value={business.problem} onChange={(problem) => setBusiness(kit, onChange, { problem })} />
      <TextBlock id="biz-proof" label="Proof" helper="Numbers and results, one per line. Ads only use numbers from here." rows={3} value={kit.proof.join("\n")} onChange={(value) => onChange({ ...kit, proof: value.split("\n").map((line) => line.trimStart()).slice(0, 6) })} />
      <TextBlock id="biz-voice" label="Voice" helper="How you write." value={kit.voice} onChange={(voice) => onChange({ ...kit, voice })} />
    </div>
  );
}

function VisualEditor({ kit, onChange }: EditorProps) {
  const visual = kit.visual || emptyVisual();
  return (
    <div className="grid gap-ws-12">
      <Tile.RadioGroup aria-label="Image style" className="grid gap-ws-5" value={visual.kind} onValueChange={(value) => onChange({ ...kit, visual: { ...visual, kind: value as VisualStyle["kind"] } })}>
        {VISUAL_KINDS.map((item) => <Tile.Radio key={item.value} value={item.value} title={item.title} description={item.description} />)}
      </Tile.RadioGroup>
      <FormField label="Notes for the image model" htmlFor="visual-notes" helperText="Colors, mood, what to show. The image is generated, not copied from your site.">
        <Textarea id="visual-notes" rows={3} value={visual.notes} onChange={(event) => onChange({ ...kit, visual: { ...visual, notes: event.target.value } })} />
      </FormField>
    </div>
  );
}
