"use client";

import { useState } from "react";
import type { BrandKit } from "@/lib/generate/types";

const field = "h-10 w-full rounded-lg border border-foreground/15 bg-white px-3 text-sm outline-none";

export function OnboardingKit({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (kit: BrandKit) => void }) {
  const [website, setWebsite] = useState("");
  const [figma, setFigma] = useState("");
  const [stage, setStage] = useState("Paste the site you want ads for.");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kit, setKit] = useState<BrandKit | null>(null);

  if (!open) return null;

  async function crawl() {
    setBusy(true);
    setError(null);
    setKit(null);
    setStage("Opening the homepage");
    try {
      const response = await fetch("/api/generate/kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website, figmaUrl: figma || null }),
      });
      if (!response.body) throw new Error("The crawl did not start.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let found: BrandKit | null = null;
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as { stage?: string; error?: string; kit?: BrandKit };
          if (event.stage) setStage(event.stage);
          if (event.error) throw new Error(event.error);
          if (event.kit) found = event.kit;
        }
      }
      if (!found) throw new Error("The site did not return a brand kit.");
      setKit(found);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read the site.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!kit) return;
    const next = { ...kit, figmaUrl: figma.trim() || kit.figmaUrl };
    localStorage.setItem("brandkin.kit", JSON.stringify(next));
    void fetch("/api/generate/kit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kit: next }),
    }).catch(() => undefined);
    onSaved(next);
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" role="dialog" aria-label="Brand kit onboarding">
      <div className="max-h-[90vh] w-[min(980px,calc(100vw-24px))] overflow-auto rounded-3xl border border-foreground/10 bg-[rgba(250,249,246,0.97)] p-5 text-foreground shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop-blur-md">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.16em] text-foreground/60 uppercase">Brand kit</p>
            <h2 className="mt-1 text-xl font-medium">Read your site before the first ad</h2>
          </div>
          <button type="button" className="text-sm underline" onClick={onClose}>Close</button>
        </div>
        {error ? <p className="mb-3 text-sm text-red-700">{error}</p> : null}
        {!kit ? (
          <div className="space-y-3">
            <p className="max-w-xl text-sm text-foreground/80">Crawl a website, or paste a Figma file link. The review keeps five things: colors, fonts, buttons, logo, and the visual style used to generate the ad image.</p>
            <input aria-label="Website URL" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://linear.app" className={field} />
            <input aria-label="Figma link" value={figma} onChange={(event) => setFigma(event.target.value)} placeholder="Figma file link, optional" className={field} />
            <p className="text-xs text-foreground/60">A Figma file is read with FIGMA_ACCESS_TOKEN. A website does not need it.</p>
            <div className="flex items-center gap-3">
              <button type="button" disabled={busy || (!website.trim() && !figma.trim())} className="h-10 rounded-full bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-40" onClick={() => void crawl()}>Read kit</button>
              <p className="text-sm text-foreground/70" role="status">{busy ? stage : "Waiting for a URL"}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-6" data-brand-kit>
            <section>
              <h3 className="text-sm font-medium">Colors</h3>
              <div className="mt-2 space-y-2">
                {kit.colors.map((color, index) => (
                  <div key={`${color.usage}-${index}`} className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="size-8 rounded-md ring-1 ring-foreground/15" style={{ background: color.hex, color: color.textOn || "#111" }} />
                    <input aria-label={`Color ${index + 1}`} value={color.hex} onChange={(event) => setKit({ ...kit, colors: kit.colors.map((item, itemIndex) => itemIndex === index ? { ...item, hex: event.target.value } : item) })} className="h-8 w-28 rounded-md border border-foreground/15 px-2" />
                    <span>{color.role}{color.surface ? ` · ${color.surface}` : ""} · {color.usage}</span>
                    {color.role === "background" ? <span>text {color.textOn}</span> : null}
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h3 className="text-sm font-medium">Fonts</h3>
              <div className="mt-2 space-y-2">
                {kit.fonts.map((font, index) => (
                  <div key={font.role} className="grid gap-2 text-xs sm:grid-cols-[90px_1fr_70px_70px]">
                    <span className="self-center uppercase tracking-wide text-foreground/60">{font.role}</span>
                    <input aria-label={`${font.role} font`} value={font.family} onChange={(event) => setKit({ ...kit, fonts: kit.fonts.map((item, itemIndex) => itemIndex === index ? { ...item, family: event.target.value } : item) })} className="h-8 rounded-md border border-foreground/15 px-2" style={{ fontFamily: font.family }} />
                    <span className="self-center">{font.weight}{font.sizePx ? ` · ${Math.round(font.sizePx)}px` : ""}</span>
                    <span className="self-center">{font.source}</span>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h3 className="text-sm font-medium">Buttons</h3>
              <div className="mt-2 flex flex-wrap gap-4">
                {kit.buttons.map((button, index) => (
                  <div key={button.role} className="space-y-2">
                    <span className="block rounded-full px-3 py-1 text-xs" style={{ borderRadius: button.shape === "pill" ? 999 : button.radiusPx, background: button.treatment === "fill" ? button.fill || "#111" : "transparent", color: button.text, border: button.treatment === "outline" ? `1px solid ${button.border || button.text}` : "0", padding: button.padding }}>{button.role}{button.hasIcon ? " →" : ""}</span>
                    <label className="block text-xs text-foreground/60">Radius
                      <input aria-label={`${button.role} radius`} type="number" value={button.radiusPx} onChange={(event) => setKit({ ...kit, buttons: kit.buttons.map((item, itemIndex) => itemIndex === index ? { ...item, radiusPx: Number(event.target.value) } : item) })} className="mt-1 h-8 w-24 rounded-md border border-foreground/15 px-2" />
                    </label>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h3 className="text-sm font-medium">Logo</h3>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <LogoMark url={kit.logo.primary} label="Primary" />
                <LogoMark url={kit.logo.light} label="Light" />
                <LogoMark url={kit.logo.dark} label="Dark" />
                <LogoMark url={kit.logo.icon} label="Icon" />
              </div>
              <label className="mt-2 inline-flex h-10 cursor-pointer items-center rounded-full bg-white px-3 text-sm ring-1 ring-foreground/15">
                Upload a logo
                <input type="file" accept="image/*,.svg" className="sr-only" onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => { if (typeof reader.result === "string") setKit({ ...kit, logo: { ...kit.logo, primary: reader.result } }); };
                  reader.readAsDataURL(file);
                }} />
              </label>
            </section>
            <section>
              <h3 className="text-sm font-medium">Supporting visual</h3>
              <p className="mt-1 text-xs text-foreground/60">A style reference for the generated image. It is not placed in the ad as a file.</p>
              <select aria-label="Visual style" value={kit.visual.kind} onChange={(event) => setKit({ ...kit, visual: { ...kit.visual, kind: event.target.value as BrandKit["visual"]["kind"] } })} className={`${field} mt-2`}>
                <option value="product-ui">Product UI</option>
                <option value="photography">Photography</option>
                <option value="illustration">Illustration</option>
                <option value="3d">3D</option>
                <option value="mixed">Mixed</option>
              </select>
              <textarea aria-label="Visual notes" value={kit.visual.notes} onChange={(event) => setKit({ ...kit, visual: { ...kit.visual, notes: event.target.value } })} className={`${field} mt-2 h-16 py-2`} />
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {kit.visual.references.map((src, index) => <img key={index} src={src} alt="" className="h-28 w-full rounded-xl object-cover object-top ring-1 ring-foreground/10" />)}
              </div>
            </section>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="h-10 rounded-full bg-foreground px-4 text-sm font-semibold text-background" onClick={save}>Use this kit</button>
              <button type="button" className="h-10 rounded-full px-3 text-sm underline" onClick={() => setKit(null)}>Read a different source</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LogoMark({ url, label }: { url: string | null; label: string }) {
  const svg = url?.startsWith("data:image/svg+xml") ? decodeURIComponent(url.split(",").slice(1).join(",")) : "";
  const safe = svg.trim().startsWith("<svg") && !/<script/i.test(svg) ? svg : "";
  return (
    <div className="space-y-1">
      <p className="text-[11px] text-foreground/50">{label}</p>
      <div className="flex h-24 items-center justify-center rounded-xl bg-neutral-200 text-neutral-950 ring-1 ring-foreground/10 [&_svg]:h-8 [&_svg]:w-auto">
      {safe ? <span dangerouslySetInnerHTML={{ __html: safe }} /> : url ? <img src={url} alt="" className="h-12 w-auto max-w-[150px] object-contain" /> : <span className="text-xs text-foreground/50">No logo</span>}
      </div>
    </div>
  );
}
