"use client";

import { useState, type ReactNode } from "react";
import { Button, Card, Chip, FormField, IconButton, InlineAlert, LinkButton, Sidepanel, TextInput, Textarea, Tile } from "@wideset/react";
import { Add01Icon, Cancel01Icon, Delete02Icon, PencilEdit02Icon, Tick02Icon, Upload04Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { Footer, Heading, ListEditor, TextBlock, type ReadingState } from "@/components/onboarding-business";
import { OnboardingSplit } from "@/components/onboarding-stage";
import { fontStack, useBrandFonts } from "@/lib/brand-fonts";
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
export const VISUAL_KINDS: { value: VisualStyle["kind"]; title: string; description: string }[] = [
  { value: "product-ui", title: "Product UI", description: "Screens of the product" },
  { value: "photography", title: "Photography", description: "Real people and places" },
  { value: "illustration", title: "Illustration", description: "Drawn shapes and scenes" },
  { value: "3d", title: "3D", description: "Rendered objects" },
  { value: "mixed", title: "Mixed", description: "A bit of everything" },
];

/** Black or white, whichever reads on this color. */
export function inkOn(hex: string): string {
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

export function hostOf(url: string): string {
  return url.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
}

export const USAGE_LABEL: Record<KitColor["usage"], string> = { page: "Page", section: "Section", cta: "Button", secondary: "Secondary", link: "Link", highlight: "Highlight" };

export function Logo({ url, name, background, className = "h-[88px]" }: { url: string | null; name: string; background: string; className?: string }) {
  const svg = url?.startsWith("data:image/svg+xml") ? decodeURIComponent(url.split(",").slice(1).join(",")) : "";
  const safe = svg.trim().startsWith("<svg") && !/<script/i.test(svg) ? svg : "";
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-ws-container-sm px-ws-9 [&_svg]:max-h-10 [&_svg]:w-auto [&_svg]:max-w-full ${className}`} style={{ background, color: inkOn(background) }}>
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
      <p className="typography-body-md text-ws-static-subtle">{label}</p>
    </div>
  );
}

export function BrandFonts({ fonts }: { fonts: KitFont[] }) {
  useBrandFonts(fonts);
  return null;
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

export function BrandButton({ button, label, font }: { button: KitButton; label: string; font: string }) {
  return <span className="inline-flex h-10 items-center px-[18px] text-[14px] font-medium whitespace-nowrap" style={{ ...buttonStyle(button), fontFamily: fontStack(font) }}>{label}</span>;
}

/** The two buttons the ads use. Made up from the palette when the site gave none. */
export function buttonsOf(kit: { buttons: KitButton[]; colors: KitColor[] }): KitButton[] {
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

export const WEIGHT_NAME: Record<number, string> = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra Bold", 900: "Black" };
const GOAL_LABEL = Object.fromEntries(AD_GOALS.map((goal) => [goal.id, goal.label])) as Record<string, string>;
const SELLS_SHORT: Record<string, string> = { b2b: "Companies", b2c: "People", both: "Companies and people" };

/** What the person told us, as quiet rows (Figma 33:120): one bordered box, 44px rows, no dividers. Shared by the brand step and the last screen. */
export function AnswerRows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="rounded-[12px] border border-ws-static-subtle">
      {rows.map(([term, value]) => (
        <div key={term} className="flex h-[44px] items-center justify-between gap-ws-9 px-ws-9 text-[14px] leading-[20px]">
          <dt className="text-ws-static-subtle">{term}</dt>
          <dd className="truncate text-right font-medium">{value}</dd>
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
        body={failed ? "Try the address again, or another page of the site." : kit ? "Check the brand on the right. Fix anything that's off, every ad uses it." : "About 30 seconds. You can watch your brand fill in."}
      />
      {failed ? <InlineAlert className="mt-ws-12" status="error" persistent message={reading.error ?? "Could not read the site."} /> : null}
      {!kit && !failed ? (
        <ol className="mt-[28px] flex flex-col gap-ws-3" aria-live="polite">
          {READ_STEPS.map((label, index) => {
            const state = done[index] ? "done" : index === current ? "now" : "later";
            return (
              <li key={label} className={`flex h-[44px] items-center gap-ws-7 rounded-[10px] px-[14px] text-[14px] leading-[20px] ${state === "now" ? "bg-ws-static-background" : ""} ${state === "later" ? "text-[#a3a3a3]" : "font-medium"}`}>
                <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full ${state === "done" ? "bg-ws-dynamic-primary-default text-ws-dynamic-on-primary-default" : state === "now" ? "border border-ws-static-strong" : "border border-ws-static-base"}`}>
                  {state === "done" ? <Hi icon={Tick02Icon} size={14} className="[&_path]:stroke-[2.5]" /> : state === "now" ? <span className="size-[4px] rounded-full bg-ws-dynamic-primary-default motion-safe:animate-pulse" /> : null}
                </span>
                <span className="flex-1">{label}<span className="sr-only">{state === "done" ? ", done" : state === "now" ? ", reading" : ""}</span></span>
                {state === "now" ? <span className="typography-body-md font-normal text-ws-static-subtle">{reading.stage || "Reading…"}</span> : null}
              </li>
            );
          })}
        </ol>
      ) : null}
      {kit ? <div className="mt-[28px]"><AnswerRows rows={answerRows(business)} /></div> : null}
      {kit ? <div className="mt-ws-12 lg:hidden">{card}</div> : null}
      <Footer
        onBack={onBack}
        onNext={failed ? onRetry : onNext}
        nextLabel={failed ? "Try another site" : kit ? "Looks right" : "Continue"}
        nextDisabled={!kit && !failed}
        roomy
      />
      {kit ? <EditPanel panel={panel} kit={kit} onChange={onChange} onClose={() => setPanel(null)} /> : null}
    </OnboardingSplit>
  );
}

/** One cell of the brand card (Figma 41:2): 20px padding, a 12px label, and Edit at the top right that shows on hover or focus. */
export function KitCell({ label, onEdit, shown = false, className = "", children }: { label: string; onEdit?: () => void; /** Edit is always in view, not only on hover. */ shown?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`group/cell relative flex min-w-0 flex-col gap-ws-7 p-[20px] ${className}`}>
      <div className="flex h-[18px] items-center justify-between gap-ws-5">
        <p className="text-[12px] leading-[16px] font-medium text-ws-static-subtle">{label}</p>
        {onEdit ? (
          <LinkButton asChild variant="secondary" size="sm" className={`gap-[6px] text-[13px] leading-[18px] ${shown ? "text-ws-static-subtle hover:text-ws-static-strong" : "opacity-0 transition-opacity group-hover/cell:opacity-100 focus-visible:opacity-100"}`}>
            <button type="button" onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`}>
              <Hi icon={PencilEdit02Icon} size={14} />
              Edit
            </button>
          </LinkButton>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/** A grey bar that shimmers while its value is read (Figma 43:22). */
function Line({ width, height = 8 }: { width: number | string; height?: number }) {
  return <span className="onboarding-shimmer block rounded-full" style={{ width, height }} />;
}

function Lines({ widths }: { widths: number[] }) {
  return <div className="flex flex-col gap-ws-7">{widths.map((width, index) => <Line key={index} width={width} />)}</div>;
}

/** The brand kit as one card, two cells a row. Fills in as the reading streams, shimmer where nothing is known yet. */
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
  const row = "flex border-t border-ws-static-subtle first:border-t-0 [&>*]:flex-1 [&>*+*]:border-l [&>*+*]:border-ws-static-subtle";
  return (
    <div className="onboarding-kit-card w-full max-w-[592px] overflow-hidden rounded-[16px] text-left text-ws-static-strong">
      <BrandFonts fonts={fonts} />
      <div className="flex flex-col">
        <div className={row}>
          <KitCell label="Logo" onEdit={edit("brand")} className="min-h-[144px]">
            <div className="flex-1" />
            {name || logoUrl ? (
              <div className="flex items-center gap-[10px]">
                {logoUrl ? <img src={logoUrl} alt="" className="max-h-9 w-auto max-w-[56px] object-contain" /> : null}
                <span className="truncate text-[22px] leading-[28px] font-medium">{name}</span>
              </div>
            ) : <Line width={160} height={20} />}
            {host ? <p className="-mt-ws-3 truncate typography-body-md text-ws-static-subtle">From {host}</p> : <Line width={100} />}
          </KitCell>
          <KitCell label="Colors" onEdit={edit("colors")}>
            <div className="flex gap-ws-5">
              {(colors.length ? colors.slice(0, 4) : [null, null, null, null]).map((color, index) => (
                <div key={index} className="flex min-w-0 flex-col items-center gap-[6px]">
                  {color ? <span className="block size-14 rounded-full" style={{ background: color.hex }} /> : <span className="onboarding-shimmer block size-14 rounded-full" />}
                  {color ? <span className="text-[11px] leading-[14px] text-ws-static-subtle uppercase">{color.hex}</span> : null}
                </div>
              ))}
            </div>
          </KitCell>
        </div>
        <div className={row}>
          <KitCell label="Type" onEdit={edit("type")}>
            <div className="grid grid-cols-2 gap-ws-12">
              {([["Headline", display, 500], ["Body", text, 400]] as const).map(([role, font, fallback]) => (
                <div key={role} className="flex min-w-0 flex-col gap-ws-5">
                  <p className={`text-[40px] leading-[44px] ${font ? "" : "onboarding-shimmer-text"}`} style={{ fontFamily: fontStack(font?.family), fontWeight: font?.weight || fallback }}>Aa</p>
                  {font ? (
                    <div className="flex min-w-0 flex-col gap-[2px] text-[13px] leading-[18px]">
                      <p className="font-medium">{role}</p>
                      <p className="truncate text-ws-static-subtle">{`${font.family} · ${WEIGHT_NAME[Math.round((font.weight || 400) / 100) * 100] ?? font.weight}`}</p>
                    </div>
                  ) : <Line width={role === "Headline" ? 96 : 72} />}
                </div>
              ))}
            </div>
          </KitCell>
          <KitCell label="Buttons" onEdit={edit("buttons")}>
            {looked ? (
              <div className="flex flex-wrap items-center gap-ws-5 [&>span]:h-[38px] [&>span]:px-ws-9 [&>span]:text-[13px] [&>span]:leading-[18px]">
                <BrandButton button={pairs[0]} label={kit?.ctas[0] || "Get started"} font={text?.family || ""} />
                <BrandButton button={pairs[1]} label="Learn more" font={text?.family || ""} />
              </div>
            ) : <div className="flex gap-ws-5"><Line width={110} height={38} /><Line width={110} height={38} /></div>}
          </KitCell>
        </div>
        <div className={row}>
          <KitCell label="Who buys" onEdit={edit("buyers")}>
            {business ? (
              business.buyers.length ? (
                <ul className="flex flex-col gap-ws-7">
                  {business.buyers.slice(0, 3).map((buyer, index) => (
                    <li key={`${buyer.name}-${index}`} className="flex items-center gap-ws-5 text-[14px] leading-[20px]">
                      <Hi icon={UserIcon} size={16} className="shrink-0 text-ws-static-subtle" />
                      <span className="truncate">{buyer.name}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="typography-body-md text-ws-static-subtle">Nothing found. Add them with Edit.</p>
            ) : <Lines widths={[220, 180, 200]} />}
          </KitCell>
          <KitCell label="What you sell" onEdit={edit("products")}>
            {business ? (
              business.products.length ? (
                <ul className="flex flex-col gap-ws-7">
                  {business.products.slice(0, 2).map((product, index) => (
                    <li key={`${product.name}-${index}`} className="flex min-w-0 flex-col gap-[2px]">
                      <p className="truncate text-[14px] leading-[20px] font-medium">{product.name}</p>
                      {product.detail ? <p className="truncate typography-body-md text-ws-static-subtle">{product.detail}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : <p className="typography-body-md text-ws-static-subtle">Nothing found. Add it with Edit.</p>
            ) : <Lines widths={[200, 150, 180]} />}
          </KitCell>
        </div>
        <div className={row}>
          <KitCell label="Positioning" onEdit={edit("positioning")}>
            {business ? (
              <p className="line-clamp-2 text-[18px] leading-[24px] font-medium">{business.positioning || kit?.tagline || "Say how you differ with Edit."}</p>
            ) : <Lines widths={[420, 300]} />}
          </KitCell>
        </div>
        <div className={row}>
          <KitCell label="Voice" onEdit={edit("positioning")}>
            {kit ? <p className="line-clamp-3 text-[14px] leading-[20px]">{kit.voice || "Not set"}</p> : <Lines widths={[220, 170]} />}
          </KitCell>
          <KitCell label="Proof" onEdit={edit("positioning")}>
            {kit ? (
              kit.proof.length ? <ul className="flex flex-col text-[14px] leading-[20px]">{kit.proof.slice(0, 3).map((line) => <li key={line} className="truncate">{line}</li>)}</ul> : <p className="typography-body-md text-ws-static-subtle">Not set</p>
            ) : <Lines widths={[200, 150, 120]} />}
          </KitCell>
        </div>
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

/** The side panel every part of the brand is edited in. */
export function PanelFrame({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Sidepanel open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Sidepanel.Panel side="right" size="sm" className="inset-y-0 right-0 max-h-none max-w-[440px] rounded-none">
        <Sidepanel.Header divider={false} className="flex-row items-center justify-between pt-[28px] pb-ws-9">
          <Sidepanel.Title className="text-[20px] leading-[28px] font-medium">{title}</Sidepanel.Title>
          <Sidepanel.Description className="sr-only">Changes save as you type.</Sidepanel.Description>
          <Sidepanel.Close asChild>
            <IconButton type="button" icon={CloseIcon} aria-label="Close" size="sm" variant="secondary" className="rounded-ws-control-full" />
          </Sidepanel.Close>
        </Sidepanel.Header>
        <Sidepanel.Content className="[&>section:first-child]:mt-0 [&>div:first-child]:mt-0">{children}</Sidepanel.Content>
        <Sidepanel.Footer>
          <Button type="button" size="lg" className="w-full rounded-ws-control-full text-[15px]" onClick={onClose}>Done</Button>
        </Sidepanel.Footer>
      </Sidepanel.Panel>
    </Sidepanel>
  );
}

function EditPanel({ panel, kit, onChange, onClose }: { panel: Panel | null; kit: BrandKit; onChange: (kit: BrandKit) => void; onClose: () => void }) {
  return (
    <PanelFrame title={panel ? PANEL_TITLE[panel] : ""} open={panel !== null} onClose={onClose}>
      {panel === "brand" ? <BrandEditor kit={kit} onChange={onChange} /> : null}
      {panel === "colors" ? <ColorsEditor kit={kit} onChange={onChange} /> : null}
      {panel === "type" ? <TypeEditor kit={kit} onChange={onChange} /> : null}
      {panel === "buttons" ? <ButtonsEditor kit={kit} onChange={onChange} /> : null}
      {panel === "buyers" ? <BuyersEditor kit={kit} onChange={onChange} /> : null}
      {panel === "products" ? <ProductsEditor kit={kit} onChange={onChange} /> : null}
      {panel === "positioning" ? <PositioningEditor kit={kit} onChange={onChange} /> : null}
      {panel === "visual" ? <VisualEditor kit={kit} onChange={onChange} /> : null}
    </PanelFrame>
  );
}

export type EditorProps = { kit: BrandKit; onChange: (kit: BrandKit) => void };

export function setBusiness(kit: BrandKit, onChange: (kit: BrandKit) => void, patch: Partial<BusinessProfile>) {
  onChange({ ...kit, business: { ...kit.business, ...patch } });
}

/** Names an ad may show as social proof. */
export function CustomersEditor({ kit, onChange }: EditorProps) {
  const [customer, setCustomer] = useState("");
  const business = kit.business;
  return (
    <section>
      <h3 className="typography-label-md" id="customers-label">Customers you can name</h3>
      <p className="typography-body-md mt-ws-3 text-ws-static-subtle">Names an ad may show as social proof.</p>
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
  );
}

export function BrandEditor({ kit, onChange }: EditorProps) {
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
      <CustomersEditor kit={kit} onChange={onChange} />
    </div>
  );
}

const COLOR_USAGES: KitColor["usage"][] = ["page", "cta", "secondary", "link", "section", "highlight"];

export function ColorsEditor({ kit, onChange }: EditorProps) {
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

export function TypeEditor({ kit, onChange }: EditorProps) {
  function ensure(role: KitFont["role"]): KitFont {
    return kit.fonts.find((font) => font.role === role) ?? { role, family: "", weight: role === "display" ? 560 : 400, sizePx: null, letterSpacing: null, source: "system", cssUrl: null };
  }
  function update(role: KitFont["role"], family: string) {
    const exists = kit.fonts.some((font) => font.role === role);
    onChange({ ...kit, fonts: exists ? kit.fonts.map((font) => (font.role === role ? { ...font, family } : font)) : [...kit.fonts, { ...ensure(role), family }] });
  }
  return (
    <div className="grid gap-ws-12">
      <BrandFonts fonts={kit.fonts} />
      {(["display", "text"] as const).map((role) => {
        const font = ensure(role);
        return (
          <div key={role}>
            <FormField label={role === "display" ? "Headlines" : "Body text"} htmlFor={`font-${role}`}>
              <TextInput id={`font-${role}`} placeholder={role === "display" ? "e.g. Inter Display" : "e.g. Inter"} value={font.family} onChange={(event) => update(role, event.target.value)} />
            </FormField>
            <p className="mt-ws-7 truncate" style={{ fontFamily: fontStack(font.family), fontWeight: font.weight, fontSize: role === "display" ? 28 : 16, lineHeight: 1.2 }}>{role === "display" ? "The quick brown fox" : "The quick brown fox jumps over the lazy dog."}</p>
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

/** Buttons are picked by eye (Figma 33:300): a shape for each button, then one color from the palette. No numbers to type. */
export function ButtonsEditor({ kit, onChange }: EditorProps) {
  const pairs = buttonsOf(kit);
  const font = kit.fonts.find((item) => item.role === "text")?.family || "";
  const palette = Array.from(new Set(kit.colors.map((color) => color.hex.toLowerCase()).filter(isHex)));
  const primary = pairs[0];
  const color = (primary.fill || "").toLowerCase();
  function update(role: KitButton["role"], patch: Partial<KitButton>) {
    const next = pairs.map((button) => (button.role === role ? { ...button, ...patch } : button));
    onChange({ ...kit, buttons: next });
  }
  return (
    <div className="flex flex-col gap-ws-12">
      {pairs.map((button) => (
        <section key={button.role} className="flex flex-col gap-[10px]">
          <h3 className="text-[13px] leading-[18px] font-medium">{button.role === "primary" ? "Primary button" : "Secondary button"}</h3>
          <Tile.RadioGroup aria-label={`${button.role} button shape`} className="grid grid-cols-3 gap-ws-5" value={button.shape} onValueChange={(value) => {
            const shape = SHAPES.find((item) => item.value === value) ?? SHAPES[1];
            update(button.role, { shape: shape.value, radiusPx: shape.radius });
          }}>
            {SHAPES.map((shape) => (
              <Tile.Radio key={shape.value} value={shape.value} aria-label={shape.title} className="min-h-0 flex-col justify-center gap-[10px] rounded-[10px] px-ws-7 py-[14px] radix-state-checked:bg-ws-static-container radix-state-checked:outline-0">
                <span className="flex [&>span]:h-8 [&>span]:px-[14px] [&>span]:text-[12px] [&>span]:leading-[16px]"><BrandButton button={{ ...button, shape: shape.value, radiusPx: shape.radius }} label="Button" font={font} /></span>
                <span className="text-[12px] leading-[16px] text-ws-static-subtle">{shape.title}</span>
              </Tile.Radio>
            ))}
          </Tile.RadioGroup>
        </section>
      ))}
      {palette.length ? (
        <section className="flex flex-col gap-[10px]">
          <h3 className="text-[13px] leading-[18px] font-medium" id="button-color">Color</h3>
          <Tile.RadioGroup aria-labelledby="button-color" orientation="horizontal" className="flex-wrap gap-ws-5" value={color} onValueChange={(hex) => update("primary", { fill: hex, text: inkOn(hex) })}>
            {palette.map((hex) => (
              <Tile.Radio key={hex} value={hex} aria-label={hex} className="min-h-0 w-auto flex-none gap-ws-5 rounded-[10px] px-[10px] py-ws-5 radix-state-checked:bg-ws-static-container radix-state-checked:outline-0">
                <span className="onboarding-swatch block size-5 rounded-[6px]" style={{ background: hex }} />
                <span className="text-[12px] leading-[16px] uppercase">{hex}</span>
              </Tile.Radio>
            ))}
          </Tile.RadioGroup>
        </section>
      ) : null}
    </div>
  );
}

export function BuyersEditor({ kit, onChange }: EditorProps) {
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

export function ProductsEditor({ kit, onChange }: EditorProps) {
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

export function VisualEditor({ kit, onChange }: EditorProps) {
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
