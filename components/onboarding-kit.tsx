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
            <p className="max-w-xl text-sm text-foreground/80">Brandkin opens the site in a browser and reads the logo, computed colors, fonts, screenshots, headlines, and calls to action. A Claude summary is added when that key is set.</p>
            <input aria-label="Website URL" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://linear.app" className={field} />
            <input aria-label="Figma link" value={figma} onChange={(event) => setFigma(event.target.value)} placeholder="Figma link, optional" className={field} />
            <div className="flex items-center gap-3">
              <button type="button" disabled={busy || !website.trim()} className="h-10 rounded-full bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-40" onClick={() => void crawl()}>Read site</button>
              <p className="text-sm text-foreground/70" role="status">{busy ? stage : "Waiting for a URL"}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4" data-brand-kit>
            <p className="text-xs text-foreground/60">{kit.summaryProvider === "anthropic" ? "Claude summary" : "Extracted from the site"} · {kit.pages.length} page{kit.pages.length === 1 ? "" : "s"}</p>
            <div className="grid gap-4 md:grid-cols-[180px_1fr]">
              <LogoMark url={kit.logoUrl} />
              <div className="space-y-2">
                <input aria-label="Brand name" value={kit.name} onChange={(event) => setKit({ ...kit, name: event.target.value })} className={field} />
                <textarea aria-label="Voice" value={kit.voice} onChange={(event) => setKit({ ...kit, voice: event.target.value })} className={`${field} h-20 py-2`} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(kit.palette.length ? kit.palette : kit.colors.map((hex) => ({ hex, role: "other" as const, count: 0 }))).map((stop) => (
                <span key={`${stop.role}-${stop.hex}`} className="inline-flex items-center gap-2 rounded-full bg-white px-2 py-1 text-xs ring-1 ring-foreground/10">
                  <span className="size-4 rounded-full ring-1 ring-foreground/20" style={{ background: stop.hex }} />
                  {stop.role} {stop.hex}
                </span>
              ))}
            </div>
            <p className="text-sm">{kit.fonts.join(", ") || "No font named on the page"}</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {kit.screenshots.map((src, index) => <img key={index} src={src} alt="" className="h-36 w-full rounded-xl object-cover object-top ring-1 ring-foreground/10" data-shot={index} />)}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="text-xs text-foreground/60">Headlines
                <textarea aria-label="Headlines" value={kit.headlines.join("\n")} onChange={(event) => setKit({ ...kit, headlines: event.target.value.split("\n").filter(Boolean) })} className={`${field} mt-1 h-24 py-2`} />
              </label>
              <label className="text-xs text-foreground/60">Calls to action
                <textarea aria-label="Calls to action" value={kit.ctas.join("\n")} onChange={(event) => setKit({ ...kit, ctas: event.target.value.split("\n").filter(Boolean) })} className={`${field} mt-1 h-24 py-2`} />
              </label>
            </div>
            {kit.audience || kit.category ? <p className="text-sm">{[kit.category, kit.audience].filter(Boolean).join(" · ")}</p> : null}
            {kit.notes.map((note) => <p key={note} className="text-xs text-foreground/60">{note}</p>)}
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-10 cursor-pointer items-center rounded-full bg-white px-3 text-sm ring-1 ring-foreground/15">
                Upload a logo
                <input type="file" accept="image/*" className="sr-only" onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => { if (typeof reader.result === "string") setKit({ ...kit, logoUrl: reader.result }); };
                  reader.readAsDataURL(file);
                }} />
              </label>
              <button type="button" className="h-10 rounded-full bg-foreground px-4 text-sm font-semibold text-background" onClick={save}>Use this kit</button>
              <button type="button" className="h-10 rounded-full px-3 text-sm underline" onClick={() => setKit(null)}>Read a different site</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LogoMark({ url }: { url: string | null }) {
  const svg = url?.startsWith("data:image/svg+xml") ? decodeURIComponent(url.split(",").slice(1).join(",")) : "";
  const safe = svg.trim().startsWith("<svg") && !/<script/i.test(svg) ? svg : "";
  return (
    <div className="flex h-28 items-center justify-center rounded-xl bg-neutral-200 text-neutral-950 ring-1 ring-foreground/10 [&_svg]:h-8 [&_svg]:w-auto">
      {safe ? <span dangerouslySetInnerHTML={{ __html: safe }} /> : url ? <img src={url} alt="" className="h-12 w-auto max-w-[150px] object-contain" /> : <span className="text-xs text-foreground/50">No logo</span>}
    </div>
  );
}
