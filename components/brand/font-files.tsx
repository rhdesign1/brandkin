"use client";

import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Select } from "@wideset/react";
import { Delete02Icon, Upload01Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { uploadOne } from "@/components/onboarding-business";
import { isSystemFont } from "@/lib/generate/font-stack";
import { readFontName } from "@/lib/generate/font-files";
import type { BrandAsset, BrandKit, KitFont } from "@/lib/generate/types";

const UploadIcon = hi(Upload01Icon);
const RemoveIcon = hi(Delete02Icon);
const MAX_FILES = 4;
const WEIGHTS = [[100, "Thin"], [200, "Extra light"], [300, "Light"], [400, "Regular"], [500, "Medium"], [600, "Semibold"], [700, "Bold"], [800, "Extra bold"], [900, "Black"]] as const;

/** A file the browser itself cannot read would fail in the ad too, so it is tried before it is sent. */
async function readable(file: File): Promise<boolean> {
  try {
    await new FontFace("Adkin font check", await file.arrayBuffer()).load();
    return true;
  } catch {
    return false;
  }
}

/** The font files of one role. With a file, ads are set in the brand's real font even when its site does not share it. */
export function FontFiles({ kit, role, onChange }: { kit: BrandKit; role: KitFont["role"]; onChange: (kit: BrandKit) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // An upload takes a while; what was typed meanwhile has to stay.
  const latest = useRef(kit);
  useEffect(() => { latest.current = kit; });
  const files = kit.business.assets.filter((asset) => asset.kind === "font" && asset.font?.role === role);
  const setAssets = (change: (assets: BrandAsset[]) => BrandAsset[], fonts = latest.current.fonts) => {
    const now = latest.current;
    onChange({ ...now, fonts, business: { ...now.business, assets: change(now.business.assets) } });
  };

  async function add(file: File) {
    setError(null);
    setBusy(true);
    try {
      if (!(await readable(file))) throw new Error("This file is not a font Adkin can read. Use WOFF2, OTF or TTF.");
      const asset = await uploadOne(file, "font");
      const named = readFontName(file.name);
      const fonts = latest.current.fonts;
      const known = fonts.find((font) => font.role === role);
      const weight = named.weight ?? known?.weight ?? (role === "display" ? 600 : 400);
      const keep = known && known.family.trim() && !isSystemFont(known.family);
      const font: KitFont = { sizePx: null, letterSpacing: null, cssUrl: null, ...known, role, source: "self-hosted", family: keep ? known.family : named.family || "Brand font", weight: keep ? known.weight : weight };
      setAssets(
        (assets) => [...assets, { ...asset, label: font.family, font: { role, weight, ...(named.variable ? { variable: true } : {}) } }],
        known ? fonts.map((item) => (item.role === role ? font : item)) : [...fonts, font],
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The upload failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-ws-5 grid justify-items-start gap-ws-3">
      {files.length ? (
        <ul className="grid w-full gap-ws-3">
          {files.map((asset) => (
            <li key={asset.key} className="flex items-center gap-ws-5 text-[13px] leading-[18px]">
              <span className="min-w-0 flex-1 truncate">{asset.name}</span>
              {files.length > 1 && !asset.font?.variable ? (
                <Select size="sm" className="w-[128px]" aria-label={`Weight of ${asset.name}`} value={String(asset.font?.weight ?? 400)} options={WEIGHTS.map(([value, label]) => ({ value: String(value), label }))} onValueChange={(value) => setAssets((assets) => assets.map((item) => (item.key === asset.key ? { ...item, font: { role, weight: Number(value) } } : item)))} />
              ) : null}
              <IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${asset.name}`} size="sm" preset="ghost" variant="secondary" onClick={() => setAssets((assets) => assets.filter((item) => item.key !== asset.key))} />
            </li>
          ))}
        </ul>
      ) : null}
      {files.length < MAX_FILES ? (
        <Button type="button" size="xs" preset="ghost" variant="secondary" className="panel-add" disabled={busy} onClick={() => input.current?.click()}>
          <Button.Icon icon={UploadIcon} />
          {busy ? "Uploading…" : files.length ? "Add another weight" : "Upload font file"}
        </Button>
      ) : null}
      {error ? <p role="alert" className="text-[13px] leading-[18px] text-ws-semantic-negative">{error}</p> : null}
      <input ref={input} type="file" accept=".woff2,.otf,.ttf" className="sr-only" tabIndex={-1} aria-label={`Upload a font file for ${role === "display" ? "headlines" : "body text"}`} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void add(file); }} />
    </div>
  );
}
