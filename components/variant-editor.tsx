"use client";

import { useEffect, useRef } from "react";
import { VariantVote } from "@/components/variant-vote";
import { AdFace } from "@/components/ad-face";
import { archetypeHtml, fontFace, primaryButton } from "@/lib/generate/templates";
import { logSignal } from "@/lib/generate/signals";
import { storedKit } from "@/lib/generate/stored-kit";
import { AD_FORMATS, type GeneratedVariant } from "@/lib/generate/types";
import { setEditing, updateVariant, useCanvasSlots, variantById } from "@/lib/generate/canvas-store";

const glass = "border border-white/20 bg-[rgba(18,18,18,0.95)] text-white shadow-[0_24px_70px_-16px_rgba(0,0,0,0.6)] backdrop-blur-md";
const field = "h-9 w-full rounded-lg border border-white/25 bg-black/55 px-3 text-white outline-none";

export function VariantEditor({ id, busy, onMore }: { id: string; busy: boolean; onMore: (variant: GeneratedVariant) => void }) {
  useCanvasSlots();
  const variant = variantById(id);
  const origin = useRef<{ headline: string; body: string; cta: string; colors: GeneratedVariant["colors"] } | null>(null);
  useEffect(() => {
    const current = variantById(id);
    if (!current) return;
    origin.current = { headline: current.headline, body: current.body, cta: current.cta, colors: { ...current.colors } };
    logSignal({ generationId: current.generationId, variantId: current.logId, kind: "opened" });
  }, [id]);
  if (!variant) return null;
  const kit = storedKit();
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
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" role="dialog" aria-label="Edit variant">
      <div className={`max-h-[86vh] w-[min(860px,calc(100vw-32px))] overflow-auto rounded-2xl p-4 ${glass}`}>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs tracking-[0.14em] text-white/80 uppercase">Edit variant · {variant.providers.copy === "gemini" ? "Gemini" : variant.providers.copy === "anthropic" ? "Claude" : "Mock copy"}</p>
          <div className="flex items-center gap-2">
            <VariantVote generationId={variant.generationId} variantId={variant.logId} />
            <button type="button" className="text-xs text-white/80 underline" onClick={close}>Close</button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-[240px_1fr]">
          <div className="relative self-start overflow-hidden rounded-xl" style={{ aspectRatio: `${variant.format.width} / ${variant.format.height}`, containerType: "size" }}>
            <AdFace
              layout={variant.layout ?? "stack"}
              headline={variant.headline}
              body={variant.body}
              cta={variant.cta}
              colors={variant.colors}
              logo={kit?.logo.primary ?? kit?.logo.icon ?? null}
              image={variant.imageUrl}
              brand={kit?.name || ""}
              display={fontFace(kit, "display")}
              text={fontFace(kit, "text")}
              button={primaryButton(kit)}
              ratio={variant.format.width / variant.format.height}
            />
          </div>
          <div className="space-y-2 text-sm">
            <input aria-label="Headline" value={variant.headline} onChange={(event) => patch({ headline: event.target.value })} className={field} />
            <textarea aria-label="Body" value={variant.body} onChange={(event) => patch({ body: event.target.value })} className={`${field} h-20 py-2`} />
            <input aria-label="CTA" value={variant.cta} onChange={(event) => patch({ cta: event.target.value })} className={field} />
            <div className="flex gap-3">
              {(["bg", "fg", "accent"] as const).map((key) => (
                <label key={key} className="flex items-center gap-1 text-[11px] text-white/75">
                  {key}
                  <input aria-label={`Color ${key}`} type="color" value={toHex(variant.colors[key])} onChange={(event) => patch({ colors: { ...variant.colors, [key]: event.target.value } })} className="h-7 w-8 bg-transparent" />
                </label>
              ))}
            </div>
            <p className="text-xs text-white/70">{variant.critique}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} className="h-9 rounded-full bg-white px-4 text-xs font-semibold text-neutral-950 disabled:opacity-50" onClick={() => {
                const current = variantById(id) || variant;
                const diff = diffNow();
                if (diff) logSignal({ generationId: current.generationId, variantId: current.logId, kind: "edited", diff });
                logSignal({ generationId: current.generationId, variantId: current.logId, kind: "more_like_this" });
                onMore(current);
              }}>More like this</button>
              <button type="button" disabled={busy} className="h-8 rounded-full border border-white/20 bg-white/15 px-3 text-xs" onClick={() => void rewrite(id).then(() => {
                const current = variantById(id);
                if (!current || !origin.current) return;
                origin.current = { headline: current.headline, body: current.body, cta: current.cta, colors: { ...current.colors } };
              })}>Regenerate copy</button>
              <button type="button" className="h-8 rounded-full border border-white/20 bg-white/15 px-3 text-xs" onClick={() => downloadHtml(variantById(id) || variant)}>Export HTML, all sizes</button>
              <button type="button" className="h-8 rounded-full border border-white/20 bg-white/15 px-3 text-xs" onClick={() => downloadPng(variantById(id) || variant)}>Export PNG, all sizes</button>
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

function downloadHtml(variant: GeneratedVariant) {
  logSignal({ generationId: variant.generationId, variantId: variant.logId, kind: "exported" });
  for (const format of AD_FORMATS) {
    const html = archetypeHtml({ archetypeNo: variant.archetypeNo, copy: variant, format, colors: variant.colors, imageUrl: variant.imageUrl, kit: storedKit() });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    link.download = `${variant.id}-${format.id}.html`;
    link.click();
  }
}

function downloadPng(variant: GeneratedVariant) {
  logSignal({ generationId: variant.generationId, variantId: variant.logId, kind: "exported" });
  for (const format of AD_FORMATS) {
    const canvas = document.createElement("canvas");
    const width = Math.min(format.width, 1080);
    const height = Math.round(width * (format.height / format.width));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.fillStyle = variant.colors.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = variant.colors.fg;
    ctx.font = `${Math.round(width / 14)}px Georgia`;
    wrapText(ctx, variant.headline, width * 0.08, height * 0.22, width * 0.84, Math.round(width / 12));
    ctx.font = `${Math.round(width / 32)}px Arial`;
    wrapText(ctx, variant.body, width * 0.08, height * 0.5, width * 0.84, Math.round(width / 22));
    ctx.fillStyle = variant.colors.accent;
    const ctaWidth = ctx.measureText(variant.cta).width + 48;
    ctx.beginPath();
    ctx.roundRect(width * 0.08, height * 0.78, ctaWidth, Math.round(width / 16), 999);
    ctx.fill();
    ctx.fillStyle = variant.colors.bg;
    ctx.fillText(variant.cta, width * 0.08 + 24, height * 0.78 + Math.round(width / 22));
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${variant.id}-${format.id}.png`;
    link.click();
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, line: number) {
  const words = text.split(" ");
  let row = "";
  let top = y;
  for (const word of words) {
    const next = row ? `${row} ${word}` : word;
    if (ctx.measureText(next).width > max) {
      ctx.fillText(row, x, top);
      row = word;
      top += line;
    } else row = next;
  }
  if (row) ctx.fillText(row, x, top);
}

function toHex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#111111";
}
