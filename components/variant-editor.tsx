"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Cancel01Icon, DashboardSquare01Icon, Download04Icon, RefreshIcon, SparklesIcon } from "@hugeicons/core-free-icons";
import { Button, DropdownMenu, FormField, IconButton, InlineAlert, SegmentedControl, Select, TextInput, Textarea } from "@wideset/react";
import { hi } from "@/components/hugeicon";
import { BrandMark } from "@/components/brand-mark";
import { VariantVote } from "@/components/variant-vote";
import { AdPreview } from "@/components/ad-preview";
import { downloadFiles, type FileType } from "@/lib/generate/download";
import { drawnColors } from "@/lib/generate/templates";
import { logSignal } from "@/lib/generate/signals";
import { storedKit } from "@/lib/generate/stored-kit";
import type { GeneratedVariant } from "@/lib/generate/types";
import { designOf } from "@/lib/render/design";
import { canDraw, editDiff, editGroups, hasAlign, hasGround, inLayout, layoutsFor, settled, withField, withLine, withParams, type EditField } from "@/lib/render/edit";
import { FAMILIES, type FamilyId, type RenderParams } from "@/lib/render/families";
import { saveEdit } from "@/lib/generate/kept-ads";
import { setEditing, updateVariant, useCanvasSlots, variantById } from "@/lib/generate/canvas-store";

const CloseIcon = hi(Cancel01Icon);
const MoreIcon = hi(SparklesIcon);
const RewriteIcon = hi(RefreshIcon);
const ExportIcon = hi(Download04Icon);
const SetIcon = hi(DashboardSquare01Icon);

const GROUNDS: { value: RenderParams["ground"]; label: string }[] = [{ value: "page", label: "Light" }, { value: "dark", label: "Dark" }, { value: "full", label: "Brand colour" }];

/** One text of the ad. Left empty where the layout needs it, it comes back as it was. */
function ZoneField({ id, field }: { id: string; field: EditField }) {
  const before = useRef(field.value);
  const name = `zone-${field.id.replace(/\./g, "-")}`;
  const shared = {
    id: name,
    "data-field": field.id,
    value: field.value,
    onFocus: () => { before.current = field.value; },
    onBlur: () => {
      const now = variantById(id);
      const next = now && settled(now, field.id, before.current);
      if (next) updateVariant(id, next);
    },
  };
  const change = (value: string) => {
    const now = variantById(id);
    if (now) updateVariant(id, withField(now, field.id, value));
  };
  return (
    <FormField label={field.label} htmlFor={name}>
      {field.long ? <Textarea {...shared} rows={3} onChange={(event) => change(event.target.value)} /> : <TextInput {...shared} onChange={(event) => change(event.target.value)} />}
    </FormField>
  );
}

/** A text a brief gives to post beside the ad: shown as it is, with one click to copy it. It is not part of the picture. */
function PostText({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-ws-3">
      <div className="flex items-center justify-between gap-ws-5">
        <p className="text-[13px] leading-[16px] font-medium text-ws-ink">{label}</p>
        <Button type="button" size="xs" preset="ghost" variant="secondary" aria-label={`Copy the ${label.toLowerCase()}`} onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => undefined); }}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="typography-body-sm whitespace-pre-wrap text-ws-static-base">{text}</p>
    </div>
  );
}

const COLOR_NAMES = { bg: "Background", fg: "Text", accent: "Accent" } as const;

/** The generated ad, laid out like a library ad's detail: the ad on the left, its copy and actions on the right. */
export function VariantEditor({ id, onMore, onCampaign }: { id: string; onMore: (variant: GeneratedVariant) => void; onCampaign: (id: string) => void }) {
  useCanvasSlots();
  const variant = variantById(id);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState<{ status: "error" | "info"; message: string } | null>(null);
  const [sizeId, setSizeId] = useState<string | null>(null);
  const origin = useRef<GeneratedVariant | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const current = variantById(id);
    if (!current) return;
    origin.current = current;
    logSignal({ generationId: current.generationId, variantId: current.logId, kind: "opened" });
  }, [id]);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !(event.target as HTMLElement | null)?.closest("[role=menu]")) {
        event.preventDefault();
        close();
      }
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
    // close reads the store, so the listener needs no other dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!variant) return null;
  const kit = storedKit();
  const brand = kit?.name || "Your brand";
  const design = designOf(variant);
  const family = FAMILIES[design.family];
  const layouts = layoutsFor(variant);
  const colors = drawnColors(variant.colors, kit, design.params.ground);
  const sizes = variant.formats ?? [variant.format];
  const size = sizes.find((item) => item.id === sizeId) ?? variant.format;
  // The frame keeps the shape of the widest size, so a switch between sizes moves nothing else.
  const ratio = Math.max(...sizes.map((item) => item.width / item.height));
  const cardHeight = "min(calc(100vh - 8rem), 46rem)";
  const mediaWidth = `min(calc(${cardHeight} * ${ratio}), calc(100vw - var(--detail-panel) - 8rem))`;
  const writer = variant.providers.copy === "openai" ? "Astra" : variant.providers.copy === "gemini" ? "Gemini" : variant.providers.copy === "anthropic" ? "Claude" : variant.providers.copy === "customer" ? "Customer" : "Brand kit";
  const stats = [
    { value: family.label, label: "layout" },
    { value: `${size.platform} ${size.label}`, label: "format" },
    { value: writer, label: "copy by" },
  ];
  async function exportAs(type: FileType) {
    const current = variantById(id) || variant!;
    if (exporting) return;
    setExporting({ png: "Making the PNG images", svg: "Making the files for Figma", html: "Making the HTML files" }[type]);
    setExportNote(null);
    const { failed, missingFonts } = await downloadFiles(current, type);
    setExporting(null);
    if (failed.length) setExportNote({ status: "error", message: failed.length === (current.formats?.length ?? 1) ? "The files could not be made. Try again." : `${failed.join(" and ")} could not be made. The other files are downloaded.` });
    else if (missingFonts.length) setExportNote({ status: "info", message: `${missingFonts.join(" and ")} has no font file here, so the files use a similar font. Upload the font in Brand to use it.` });
    if (failed.length < (current.formats?.length ?? 1)) logSignal({ generationId: current.generationId, variantId: current.logId, kind: "exported" });
  }
  function patch(next: Partial<GeneratedVariant>) {
    updateVariant(id, next);
  }
  /** Logs what was changed since the last time and keeps the ad as it is now. */
  function keepEdit() {
    const current = variantById(id);
    if (!current || !origin.current) return;
    const diff = editDiff(origin.current, current);
    if (!diff) return;
    origin.current = current;
    logSignal({ generationId: current.generationId, variantId: current.logId, kind: "edited", diff });
    saveEdit(current);
  }
  function close() {
    keepEdit();
    setEditing(null);
  }
  /** A click on a text of the ad goes to its field. */
  function toField(event: MouseEvent) {
    const zone = (event.target as Element).closest<HTMLElement>("[data-zone]")?.dataset.zone;
    const field = zone ? panel.current?.querySelector<HTMLElement>(`[data-field="${zone}"]`) : null;
    if (!field) return;
    field.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    field.focus({ preventScroll: true });
  }
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-foreground/40 backdrop-blur-[6px]" onClick={close} />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-ws-14">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="variant-title"
          className="pointer-events-auto relative flex overflow-hidden rounded-ws-container-xl bg-ws-static-container text-ws-static-strong shadow-xl"
          style={{ height: cardHeight }}
        >
          <div className="grid shrink-0 place-items-center bg-ws-static-background" style={{ width: mediaWidth }}>
            <div className="ad-zones relative overflow-hidden" onClick={toField} style={{ width: `min(100%, calc(${cardHeight} * ${size.width / size.height}))`, aspectRatio: size.width / size.height }}>
              <AdPreview variant={variant} size={size} />
            </div>
          </div>

          <div className="flex w-(--detail-panel) shrink-0 flex-col">
            <div ref={panel} className="flex min-h-0 flex-1 flex-col gap-ws-12 overflow-y-auto p-ws-14">
              <div className="flex items-start gap-ws-7">
                <div className="flex min-w-0 flex-1 items-center gap-ws-5 pt-ws-4">
                  {kit?.logo.icon || kit?.logo.primary ? (
                    <img src={kit.logo.icon || kit.logo.primary || ""} alt="" className="size-5 shrink-0 rounded-ws-control-full object-contain" />
                  ) : (
                    <BrandMark company={brand} />
                  )}
                  <p className="typography-body-md truncate">
                    <span className="text-ws-static-strong">{brand}</span>
                    <span className="text-ws-static-subtle"> · generated ad</span>
                  </p>
                </div>
                <VariantVote generationId={variant.generationId} variantId={variant.logId} className="pt-ws-3" />
                <IconButton icon={CloseIcon} aria-label="Close" size="sm" preset="ghost" variant="secondary" className="close-x" onClick={close} />
              </div>

              <h2 id="variant-title" className="typography-title-sm text-ws-static-strong">Edit this ad</h2>

              <dl className="grid grid-cols-3 gap-ws-9">
                {stats.map((stat) => (
                  <div key={stat.label} className="flex min-w-0 flex-col gap-ws-2">
                    <dd className="typography-subtitle-md truncate text-ws-static-strong">{stat.value}</dd>
                    <dt className="typography-body-sm order-last text-ws-static-subtle">{stat.label}</dt>
                  </div>
                ))}
              </dl>

              {sizes.length > 1 ? (
                <SegmentedControl aria-label="Size" size="sm" value={size.id} onValueChange={(value) => setSizeId(String(value))}>
                  {sizes.map((item) => <SegmentedControl.Item key={item.id} value={item.id}>{item.label}</SegmentedControl.Item>)}
                </SegmentedControl>
              ) : null}

              <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => { keepEdit(); onCampaign(id); }}>
                <Button.Icon icon={SetIcon} />
                Make a campaign set
              </Button>

              <div className="flex flex-col gap-ws-9">
                {editGroups(variant).map((group, index) => group.title ? (
                  <fieldset key={`${index}-${group.title}`} className="flex flex-col">
                    <legend className="mt-ws-5 mb-ws-7 typography-subtitle-sm text-ws-static-strong">{group.title}</legend>
                    <div className="flex flex-col gap-ws-7">{group.fields.map((field) => <ZoneField key={field.id} id={id} field={field} />)}</div>
                  </fieldset>
                ) : group.fields.map((field) => <ZoneField key={field.id} id={id} field={field} />))}
                {variant.post ? (
                  <fieldset className="flex flex-col">
                    <legend className="mt-ws-5 mb-ws-7 typography-subtitle-sm text-ws-static-strong">To post with this ad</legend>
                    <div className="flex flex-col gap-ws-7">
                      {variant.post.caption ? <PostText label="Caption" text={variant.post.caption} /> : null}
                      {variant.post.headline ? <PostText label="Headline under the ad" text={variant.post.headline} /> : null}
                      {variant.post.button ? <PostText label="Button" text={variant.post.button} /> : null}
                    </div>
                  </fieldset>
                ) : null}
                {variant.lines?.length ? (
                  <div className="flex flex-col gap-ws-4">
                    <p className="text-[13px] leading-[16px] font-medium text-ws-ink">Other headlines for this ad</p>
                    {variant.lines.map((line) => (
                      <Button key={line} type="button" size="sm" preset="border" variant="secondary" className="h-auto w-full justify-start py-ws-4 text-left whitespace-normal" onClick={() => patch(withLine(variant, line))}>{line}</Button>
                    ))}
                  </div>
                ) : null}
                {layouts.length > 1 ? (
                  <FormField label="Layout" htmlFor="variant-layout">
                    <Select id="variant-layout" options={layouts.map((value) => ({ value, label: FAMILIES[value].label }))} value={design.family} onValueChange={(value) => { if (canDraw(value as FamilyId, variant)) patch(inLayout(variant, value as FamilyId)); }} />
                  </FormField>
                ) : null}
                {hasGround(design.family) ? (
                  <div className="flex flex-col gap-ws-5">
                  <p className="text-[13px] leading-[16px] font-medium text-ws-ink">Background</p>
                  <SegmentedControl aria-label="Background" size="sm" className="self-start" value={design.params.ground} onValueChange={(value) => patch(withParams(variant, { ground: value as RenderParams["ground"] }))}>
                    {GROUNDS.map((ground) => <SegmentedControl.Item key={ground.value} value={ground.value}>{ground.label}</SegmentedControl.Item>)}
                  </SegmentedControl>
                  </div>
                ) : null}
                {hasAlign(design.family) ? (
                  <div className="flex flex-col gap-ws-5">
                  <p className="text-[13px] leading-[16px] font-medium text-ws-ink">Text</p>
                  <SegmentedControl aria-label="Text alignment" size="sm" className="self-start" value={design.params.align} onValueChange={(value) => patch(withParams(variant, { align: value as RenderParams["align"] }))}>
                    <SegmentedControl.Item value="left">Left</SegmentedControl.Item>
                    <SegmentedControl.Item value="center">Centred</SegmentedControl.Item>
                  </SegmentedControl>
                  </div>
                ) : null}
                <fieldset className="flex flex-col gap-ws-5">
                  <legend className="mb-ws-5 text-[13px] leading-[16px] font-medium text-ws-ink">Colours</legend>
                  <div className="flex flex-wrap gap-ws-9">
                    {(["bg", "fg", "accent"] as const).map((key) => (
                      <label key={key} className="typography-body-md flex cursor-pointer items-center gap-ws-5 text-ws-static-base">
                        <span className="relative size-7 overflow-hidden rounded-ws-control-full border border-ws-static-base" style={{ background: colors[key] }}>
                          <input
                            aria-label={`${COLOR_NAMES[key]} colour`}
                            type="color"
                            value={toHex(colors[key])}
                            // A color picked by hand replaces the brand's gradient.
                            onChange={(event) => patch({ colors: { bg: colors.bg, fg: colors.fg, accent: colors.accent, [key]: event.target.value } })}
                            className="absolute inset-0 size-full cursor-pointer opacity-0"
                          />
                        </span>
                        {COLOR_NAMES[key]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </div>

            {exportNote ? <div className="px-ws-14 pb-ws-9"><InlineAlert status={exportNote.status} persistent message={exportNote.message} /></div> : null}
            <span role="status" className="sr-only">{exporting ?? ""}</span>
            <div className="flex items-center gap-ws-5 border-t border-ws-static-subtle px-ws-14 py-ws-9">
              <Button
                type="button"
                size="md"
                preset="filled"
                variant="primary"
                className="flex-1"
                onClick={() => {
                  const current = variantById(id) || variant;
                  keepEdit();
                  logSignal({ generationId: current.generationId, variantId: current.logId, kind: "more_like_this" });
                  onMore(current);
                }}
              >
                <Button.Icon icon={MoreIcon} />
                More like this
              </Button>
              <IconButton
                icon={RewriteIcon}
                aria-label="Rewrite the copy"
                title="Rewrite the copy"
                size="md"
                preset="border"
                variant="secondary"
                onClick={() => void rewrite(id).then(() => {
                  const current = variantById(id);
                  if (!current) return;
                  origin.current = current;
                  saveEdit(current);
                })}
              />
              <DropdownMenu>
                <DropdownMenu.Trigger asChild>
                  <IconButton icon={ExportIcon} aria-label="Export" title={exporting ? `${exporting}…` : "Export"} disabled={Boolean(exporting)} size="md" preset="border" variant="secondary" />
                </DropdownMenu.Trigger>
                <DropdownMenu.Content side="top" align="end" sideOffset={8}>
                  <DropdownMenu.Label>Export every size</DropdownMenu.Label>
                  <DropdownMenu.Item onSelect={() => void exportAs("png")}>PNG images</DropdownMenu.Item>
                  <DropdownMenu.Item onSelect={() => void exportAs("svg")}>Layers for Figma (SVG)</DropdownMenu.Item>
                  <DropdownMenu.Item onSelect={() => void exportAs("html")}>HTML files</DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

async function rewrite(id: string) {
  const variant = variantById(id);
  if (!variant) return;
  const response = await fetch("/api/generate/copy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ headline: variant.headline, body: variant.body, cta: variant.cta }),
  });
  const payload = await response.json() as { headline?: string; body?: string; cta?: string };
  if (response.ok && payload.headline) {
    const next = { headline: payload.headline, body: payload.body || variant.body, cta: payload.cta || variant.cta };
    updateVariant(id, next);
    logSignal({
      generationId: variant.generationId,
      variantId: variant.logId,
      kind: "regenerated",
      diff: {
        headline: { from: variant.headline, to: next.headline },
        body: { from: variant.body, to: next.body },
        cta: { from: variant.cta, to: next.cta },
      },
    });
  }
}

function toHex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#111111";
}
