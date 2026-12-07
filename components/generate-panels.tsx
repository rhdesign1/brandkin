"use client";

import type { AdFormat, BrandKit, GeneratedVariant, HookIdea } from "@/lib/generate/types";
import { AD_FORMATS } from "@/lib/generate/types";
import type { Reference } from "@/components/references";

const glass = "rounded-2xl border border-white/10 bg-[rgba(29,29,29,0.78)] text-white shadow-lg backdrop-blur-md";

export function GeneratePanels(props: {
  stage: "kit" | "options" | "hooks" | "results" | "editor" | null;
  busy: boolean;
  error: string | null;
  mock: boolean;
  kit: BrandKit | null;
  website: string;
  figma: string;
  platform: "Meta" | "LinkedIn";
  formatId: string;
  references: Reference[];
  ideas: HookIdea[];
  variants: GeneratedVariant[];
  editing: GeneratedVariant | null;
  onWebsite: (value: string) => void;
  onFigma: (value: string) => void;
  onScrape: () => void;
  onConfirmKit: () => void;
  onKitChange: (patch: Partial<BrandKit>) => void;
  onPlatform: (value: "Meta" | "LinkedIn") => void;
  onFormat: (id: string) => void;
  onUpload: (file: File) => void;
  onEditKit: () => void;
  onPickHook: (idea: HookIdea) => void;
  onOpen: (variant: GeneratedVariant) => void;
  onEdit: (patch: Partial<GeneratedVariant>) => void;
  onMore: () => void;
  onRegenerateCopy: () => void;
  onPng: () => void;
  onHtml: () => void;
  onClose: () => void;
}) {
  if (!props.stage) return null;
  return (
    <div data-generate-panel={props.stage} className={`pointer-events-auto max-h-[58vh] w-[min(920px,calc(100vw-24px))] overflow-auto p-4 ${glass}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs tracking-[0.14em] text-white/60 uppercase">{title(props.stage)}{props.mock ? " · Mock provider" : ""}</p>
        <button type="button" className="text-xs text-white/70 underline" onClick={props.onClose}>Close</button>
      </div>
      {props.error ? <p className="mb-2 text-sm text-red-300">{props.error}</p> : null}
      {props.stage === "kit" ? <KitStep {...props} /> : null}
      {props.stage === "options" ? <OptionsStep {...props} /> : null}
      {props.stage === "hooks" ? <HookStep {...props} /> : null}
      {props.stage === "results" ? <Results {...props} /> : null}
      {props.stage === "editor" && props.editing ? <Editor {...props} variant={props.editing} /> : null}
    </div>
  );
}

function title(stage: string): string {
  if (stage === "kit") return "Brand kit";
  if (stage === "options") return "Attachments";
  if (stage === "hooks") return "Hooks";
  if (stage === "editor") return "Edit variant";
  return "Variants";
}

function KitStep(props: { website: string; figma: string; kit: BrandKit | null; busy: boolean; onWebsite: (v: string) => void; onFigma: (v: string) => void; onScrape: () => void; onConfirmKit: () => void; onKitChange: (patch: Partial<BrandKit>) => void }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="text-white/75">Paste a website. Brandkin reads the public page for a name, colors, logo, and a screenshot. A Figma link is saved for later. Edit the fields, then confirm.</p>
      <input value={props.website} onChange={(event) => props.onWebsite(event.target.value)} placeholder="https://linear.app" aria-label="Website URL" className="h-9 w-full rounded-lg bg-white/10 px-3 outline-none" />
      <input value={props.figma} onChange={(event) => props.onFigma(event.target.value)} placeholder="Figma link, optional" aria-label="Figma link" className="h-9 w-full rounded-lg bg-white/10 px-3 outline-none" />
      <div className="flex gap-2">
        <button type="button" disabled={props.busy} className="h-8 rounded-full bg-white px-3 text-xs font-medium text-black disabled:opacity-50" onClick={props.onScrape}>Read site</button>
        <button type="button" disabled={!props.kit || props.busy} className="h-8 rounded-full bg-white/10 px-3 text-xs disabled:opacity-40" onClick={props.onConfirmKit}>Use this kit</button>
      </div>
      {props.kit ? <KitPreview kit={props.kit} onEdit={props.onKitChange} /> : null}
    </div>
  );
}

function KitPreview({ kit, onEdit }: { kit: BrandKit; onEdit: (patch: Partial<BrandKit>) => void }) {
  return (
    <div data-brand-kit className="space-y-2 rounded-xl bg-white/5 p-3">
      <p className="text-xs text-white/50">{kit.source === "mock" ? "Mock fill" : "From the site"} · {kit.brandId}</p>
      <input aria-label="Brand name" value={kit.name} onChange={(event) => onEdit({ name: event.target.value })} className="h-8 w-full rounded-lg bg-white/10 px-2" />
      <input aria-label="Voice" value={kit.voice} onChange={(event) => onEdit({ voice: event.target.value })} className="h-8 w-full rounded-lg bg-white/10 px-2" />
      <input aria-label="Colors" value={kit.colors.join(", ")} onChange={(event) => onEdit({ colors: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) })} className="h-8 w-full rounded-lg bg-white/10 px-2" />
      <div className="flex gap-1">{kit.colors.map((color) => <span key={color} className="size-6 rounded-full ring-1 ring-white/20" style={{ background: color }} />)}</div>
      <p className="text-xs text-white/60">{kit.fonts.join(", ") || "No font named on the page"}</p>
      {kit.notes.map((note) => <p key={note} className="text-xs text-white/50">{note}</p>)}
    </div>
  );
}

function OptionsStep(props: { kit: BrandKit | null; platform: "Meta" | "LinkedIn"; formatId: string; references: Reference[]; onPlatform: (v: "Meta" | "LinkedIn") => void; onFormat: (id: string) => void; onUpload: (file: File) => void; onEditKit: () => void }) {
  const formats = AD_FORMATS.filter((item) => item.platform === props.platform);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-2">
        <p className="text-xs text-white/70">Brand: {props.kit?.name ?? "None yet"}</p>
        <button type="button" className="h-8 rounded-full bg-white/10 px-3 text-xs" onClick={props.onEditKit}>{props.kit ? "Change brand" : "Add a brand"}</button>
      </div>
      <div className="flex gap-2">
        {(["Meta", "LinkedIn"] as const).map((item) => (
          <button key={item} type="button" data-on={props.platform === item} className="h-8 rounded-full bg-white/10 px-3 text-xs data-[on=true]:bg-white data-[on=true]:text-black" onClick={() => props.onPlatform(item)}>{item}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {formats.map((item: AdFormat) => (
          <button key={item.id} type="button" data-on={props.formatId === item.id} className="h-8 rounded-full bg-white/10 px-3 text-xs data-[on=true]:bg-white data-[on=true]:text-black" onClick={() => props.onFormat(item.id)}>{item.label}</button>
        ))}
      </div>
      <p className="text-xs text-white/60">References: {props.references.length ? props.references.map((item) => item.company).join(", ") : "Use “Use for my brand” on a library card."}</p>
      <label className="inline-flex h-8 cursor-pointer items-center rounded-full bg-white/10 px-3 text-xs">
        Upload an asset
        <input type="file" accept="image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) props.onUpload(file); }} />
      </label>
    </div>
  );
}

function HookStep(props: { ideas: HookIdea[]; busy: boolean; onPickHook: (idea: HookIdea) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {props.ideas.map((idea) => (
        <button key={idea.id} type="button" disabled={props.busy} data-hook={idea.id} className="max-w-xs rounded-2xl bg-white/10 px-3 py-2 text-left text-sm disabled:opacity-50" onClick={() => props.onPickHook(idea)}>
          <span className="block font-medium">{idea.hook}</span>
          <span className="mt-1 block text-xs text-white/60">{idea.archetype}{idea.example ? ` · like ${idea.example.company}: ${idea.example.hook}` : ""}</span>
        </button>
      ))}
    </div>
  );
}

function Results(props: { variants: GeneratedVariant[]; onOpen: (variant: GeneratedVariant) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {props.variants.map((variant) => (
        <button key={variant.id} type="button" data-variant={variant.id} className="overflow-hidden rounded-xl text-left" style={{ background: variant.colors.bg, color: variant.colors.fg }} onClick={() => props.onOpen(variant)}>
          <div className="p-3">
            <p className="text-[10px] tracking-widest uppercase opacity-70">{variant.archetype} · {Math.round(variant.score * 100)}</p>
            <p className="mt-2 font-serif text-lg leading-none">{variant.headline}</p>
            <p className="mt-2 text-xs opacity-80">{variant.providers.image === "mock" ? "Mock visual" : "Higgsfield visual"} · {variant.providers.copy}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

function toHex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#111111";
}

function Editor(props: { variant: GeneratedVariant; busy: boolean; onEdit: (patch: Partial<GeneratedVariant>) => void; onMore: () => void; onRegenerateCopy: () => void; onPng: () => void; onHtml: () => void }) {
  const variant = props.variant;
  return (
    <div className="grid gap-3 md:grid-cols-[220px_1fr]">
      <div className="rounded-xl p-3" style={{ background: variant.colors.bg, color: variant.colors.fg }}>
        <p className="font-serif text-xl leading-none">{variant.headline}</p>
        <p className="mt-2 text-xs">{variant.body}</p>
        <span className="mt-3 inline-block rounded-full px-2 py-1 text-[11px]" style={{ background: variant.colors.accent }}>{variant.cta}</span>
      </div>
      <div className="space-y-2 text-sm">
        <input aria-label="Headline" value={variant.headline} onChange={(event) => props.onEdit({ headline: event.target.value })} className="h-8 w-full rounded-lg bg-white/10 px-2" />
        <textarea aria-label="Body" value={variant.body} onChange={(event) => props.onEdit({ body: event.target.value })} className="h-16 w-full rounded-lg bg-white/10 px-2 py-1" />
        <input aria-label="CTA" value={variant.cta} onChange={(event) => props.onEdit({ cta: event.target.value })} className="h-8 w-full rounded-lg bg-white/10 px-2" />
        <div className="flex gap-2">
          {(["bg", "fg", "accent"] as const).map((key) => (
            <label key={key} className="flex items-center gap-1 text-[11px] text-white/60">
              {key}
              <input aria-label={`Color ${key}`} type="color" value={toHex(variant.colors[key])} onChange={(event) => props.onEdit({ colors: { ...variant.colors, [key]: event.target.value } })} className="h-7 w-8 bg-transparent" />
            </label>
          ))}
        </div>
        <p className="text-xs text-white/50">{variant.imageUrl ? "Background image is attached. Type stays in the template." : "Mock visual. Type stays in the template. Image prompt: "}{variant.imageUrl ? "" : variant.imagePrompt}</p>
        <p className="text-xs text-white/50">{variant.critique}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="h-8 rounded-full bg-white px-3 text-xs font-medium text-black" onClick={props.onMore} disabled={props.busy}>More like this</button>
          <button type="button" className="h-8 rounded-full bg-white/10 px-3 text-xs" onClick={props.onRegenerateCopy} disabled={props.busy}>Regenerate copy</button>
          <button type="button" className="h-8 rounded-full bg-white/10 px-3 text-xs" onClick={props.onPng}>Export PNG, all sizes</button>
          <button type="button" className="h-8 rounded-full bg-white/10 px-3 text-xs" onClick={props.onHtml}>Export HTML, all sizes</button>
        </div>
      </div>
    </div>
  );
}
