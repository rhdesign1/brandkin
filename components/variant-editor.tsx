"use client";

import { useEffect, useRef, useState } from "react";
import { Cancel01Icon, Download04Icon, RefreshIcon, SparklesIcon } from "@hugeicons/core-free-icons";
import { Button, DropdownMenu, FormField, IconButton, SegmentedControl, TextInput, Textarea } from "@wideset/react";
import { hi } from "@/components/hugeicon";
import { BrandMark } from "@/components/brand-mark";
import { VariantVote } from "@/components/variant-vote";
import { AdPreview } from "@/components/ad-preview";
import { adPngs } from "@/lib/generate/ad-image";
import { cardLogo } from "@/lib/generate/ad-logo";
import { archetypeHtml, drawnColors, fontFace, primaryButton } from "@/lib/generate/templates";
import { logSignal } from "@/lib/generate/signals";
import { storedKit } from "@/lib/generate/stored-kit";
import { AD_FORMATS, type GeneratedVariant } from "@/lib/generate/types";
import { setEditing, updateVariant, useCanvasSlots, variantById } from "@/lib/generate/canvas-store";

const CloseIcon = hi(Cancel01Icon);
const MoreIcon = hi(SparklesIcon);
const RewriteIcon = hi(RefreshIcon);
const ExportIcon = hi(Download04Icon);

const LAYOUT_NAMES: Record<string, string> = { photo: "Photo", split: "Split", stat: "Big number", quote: "Quote", type: "Type only", stack: "Classic" };
const COLOR_NAMES = { bg: "Background", fg: "Text", accent: "Accent" } as const;

/** The generated ad, laid out like a library ad's detail: the ad on the left, its copy and actions on the right. */
export function VariantEditor({ id, onMore }: { id: string; onMore: (variant: GeneratedVariant) => void }) {
  useCanvasSlots();
  const variant = variantById(id);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [sizeId, setSizeId] = useState<string | null>(null);
  const origin = useRef<{ headline: string; body: string; cta: string; colors: GeneratedVariant["colors"] } | null>(null);
  useEffect(() => {
    const current = variantById(id);
    if (!current) return;
    origin.current = { headline: current.headline, body: current.body, cta: current.cta, colors: { ...current.colors } };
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
  const layout = variant.layout ?? "stack";
  const colors = drawnColors(variant.colors, kit, layout);
  const sizes = variant.formats ?? [variant.format];
  const size = sizes.find((item) => item.id === sizeId) ?? variant.format;
  // The frame keeps the shape of the widest size, so a switch between sizes moves nothing else.
  const ratio = Math.max(...sizes.map((item) => item.width / item.height));
  const cardHeight = "min(calc(100vh - 8rem), 46rem)";
  const mediaWidth = `min(calc(${cardHeight} * ${ratio}), calc(100vw - var(--detail-panel) - 8rem))`;
  const writer = variant.providers.copy === "openai" ? "Astra" : variant.providers.copy === "gemini" ? "Gemini" : variant.providers.copy === "anthropic" ? "Claude" : "Brand kit";
  const stats = [
    { value: LAYOUT_NAMES[variant.layout ?? "stack"] ?? "Classic", label: "layout" },
    { value: `${size.platform} ${size.label}`, label: "format" },
    { value: writer, label: "copy by" },
  ];
  async function exportPng() {
    if (exporting) return;
    setExporting(true);
    setExportError(false);
    try {
      await downloadPng(variantById(id) || variant!);
    } catch (error) {
      console.error("[export] png failed:", error);
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }
  function patch(next: Partial<GeneratedVariant>) {
    updateVariant(id, next);
  }
  function diffNow(): Record<string, unknown> | null {
    const current = variantById(id);
    const start = origin.current;
    if (!current || !start) return null;
    const diff: Record<string, unknown> = {};
    if (current.headline !== start.headline) diff.headline = { from: start.headline, to: current.headline };
    if (current.body !== start.body) diff.body = { from: start.body, to: current.body };
    if (current.cta !== start.cta) diff.cta = { from: start.cta, to: current.cta };
    if (JSON.stringify(current.colors) !== JSON.stringify(start.colors)) diff.colors = { from: start.colors, to: current.colors };
    return Object.keys(diff).length ? diff : null;
  }
  function close() {
    const current = variantById(id);
    const diff = diffNow();
    if (diff && current) logSignal({ generationId: current.generationId, variantId: current.logId, kind: "edited", diff });
    setEditing(null);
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
            <div className="relative overflow-hidden" style={{ width: `min(100%, calc(${cardHeight} * ${size.width / size.height}))`, aspectRatio: size.width / size.height }}>
              <AdPreview variant={variant} size={size} />
            </div>
          </div>

          <div className="flex w-(--detail-panel) shrink-0 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-ws-12 overflow-y-auto p-ws-14">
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

              <div className="flex flex-col gap-ws-9">
                <FormField label="Headline" htmlFor="variant-headline">
                  <TextInput id="variant-headline" value={variant.headline} onChange={(event) => patch(variant.quoteBy
                    // A customer's words changed are no longer theirs: the card then signs with the logo.
                    ? { headline: event.target.value, quoteBy: undefined }
                    : { headline: event.target.value })} />
                </FormField>
                <FormField label="Body" htmlFor="variant-body">
                  <Textarea id="variant-body" rows={4} value={variant.body} onChange={(event) => patch({ body: event.target.value })} />
                </FormField>
                <FormField label="Button" htmlFor="variant-cta">
                  <TextInput id="variant-cta" value={variant.cta} onChange={(event) => patch({ cta: event.target.value })} />
                </FormField>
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

            {exportError ? <p role="alert" className="typography-body-md px-ws-14 pb-ws-9 text-ws-semantic-negative">The PNG images could not be made. Try again, or export the HTML files.</p> : null}
            <span role="status" className="sr-only">{exporting ? "Making the PNG images" : ""}</span>
            <div className="flex items-center gap-ws-5 border-t border-ws-static-subtle px-ws-14 py-ws-9">
              <Button
                type="button"
                size="md"
                preset="filled"
                variant="primary"
                className="flex-1"
                onClick={() => {
                  const current = variantById(id) || variant;
                  const diff = diffNow();
                  if (diff) logSignal({ generationId: current.generationId, variantId: current.logId, kind: "edited", diff });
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
                  if (!current || !origin.current) return;
                  origin.current = { headline: current.headline, body: current.body, cta: current.cta, colors: { ...current.colors } };
                })}
              />
              <DropdownMenu>
                <DropdownMenu.Trigger asChild>
                  <IconButton icon={ExportIcon} aria-label="Export" title={exporting ? "Making the PNG images…" : "Export"} disabled={exporting} size="md" preset="border" variant="secondary" />
                </DropdownMenu.Trigger>
                <DropdownMenu.Content side="top" align="end" sideOffset={8}>
                  <DropdownMenu.Label>Export every size</DropdownMenu.Label>
                  <DropdownMenu.Item onSelect={() => void exportPng()}>PNG images</DropdownMenu.Item>
                  <DropdownMenu.Item onSelect={() => downloadHtml(variantById(id) || variant)}>HTML files</DropdownMenu.Item>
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

function save(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

function downloadHtml(variant: GeneratedVariant) {
  logSignal({ generationId: variant.generationId, variantId: variant.logId, kind: "exported" });
  for (const format of AD_FORMATS) {
    const kit = storedKit();
    const layout = variant.layout ?? "stack";
    const html = archetypeHtml({ archetypeNo: variant.archetypeNo, copy: variant, format, layout, colors: drawnColors(variant.colors, kit, layout), imageUrl: variant.imageUrl, icons: variant.icons, kit });
    save(new Blob([html], { type: "text/html" }), `${variant.id}-${format.id}.html`);
  }
}

/** Every size as a picture of the ad as it is on screen. */
async function downloadPng(variant: GeneratedVariant) {
  const kit = storedKit();
  const layout = variant.layout ?? "stack";
  const ad = {
    layout,
    headline: variant.headline,
    body: variant.body,
    cta: variant.cta,
    colors: drawnColors(variant.colors, kit, layout),
    logo: cardLogo(kit),
    image: variant.imageUrl,
    icons: variant.icons,
    brand: kit?.name || "",
    display: fontFace(kit, "display"),
    text: fontFace(kit, "text"),
    button: primaryButton(kit),
    quoteBy: variant.quoteBy,
  };
  const files: { name: string; blob: Blob }[] = [];
  for await (const { size, blob } of adPngs(ad, AD_FORMATS)) files.push({ name: `${variant.id}-${size.id}.png`, blob });
  for (const file of files) save(file.blob, file.name);
  logSignal({ generationId: variant.generationId, variantId: variant.logId, kind: "exported" });
}

function toHex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#111111";
}
