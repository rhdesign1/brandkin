"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { AdModal, mediaSrc } from "@/components/ad-modal";
import { Poster } from "@/components/poster";
import { Button } from "@/components/primitives";
import type { BrandGroup } from "@/lib/brand-groups";
import type { Candidate } from "@/lib/candidates";
import { creativeRatio } from "@/lib/feed";
import type { Ad } from "@/lib/types";
import { normalizeAd } from "@/lib/validate";

const CARD_HEIGHT = 240;

function preview(candidate: Candidate): Ad {
  return normalizeAd({
    id: candidate.id,
    company: candidate.company || "Unknown",
    platform: candidate.platform,
    format: candidate.format || "single image",
    mediaType: candidate.media_type,
    storageKey: candidate.storage_key,
    mediaAvailable: Boolean(candidate.storage_key),
    width: candidate.width,
    height: candidate.height,
    cropTop: candidate.crop_top,
    cropRight: candidate.crop_right,
    cropBottom: candidate.crop_bottom,
    cropLeft: candidate.crop_left,
    hook: candidate.hook,
    hookType: candidate.hook_type,
    archetypeNo: candidate.archetype_no,
    introText: candidate.intro_text,
    cta: candidate.cta,
    sourceUrl: candidate.source_url,
    source: "ad-scout",
    sourceOrigin: candidate.platform === "Meta" ? "meta_ad_library" : "linkedin_ad_library",
    dateAdded: "2026-12-04",
  });
}

function cardWidth(candidate: Candidate): number {
  const cropTop = candidate.crop_top ?? 0;
  const cropRight = candidate.crop_right ?? 0;
  const cropBottom = candidate.crop_bottom ?? 0;
  const cropLeft = candidate.crop_left ?? 0;
  const fullW = candidate.width ?? 0;
  const fullH = candidate.height ?? 0;
  const viewW = fullW > 0 ? Math.max(1, fullW - cropLeft - cropRight) : 0;
  const viewH = fullH > 0 ? Math.max(1, fullH - cropTop - cropBottom) : 0;
  const ratio = viewW && viewH ? viewW / viewH : creativeRatio({ format: candidate.format, mediaType: candidate.media_type });
  return Math.max(140, Math.round(CARD_HEIGHT * ratio));
}

function CroppedMedia({ ad, serveMedia }: { ad: Ad; serveMedia: boolean }) {
  const crop = {
    top: ad.cropTop ?? 0,
    right: ad.cropRight ?? 0,
    bottom: ad.cropBottom ?? 0,
    left: ad.cropLeft ?? 0,
  };
  const trimmed = crop.top + crop.right + crop.bottom + crop.left > 0 && ad.width && ad.height;
  const showFile = Boolean(ad.storageKey && (serveMedia || ad.mediaAvailable));
  if (!showFile || ad.mediaType === "video") {
    if (showFile && ad.mediaType === "video") {
      return <video src={mediaSrc(ad)} className="h-full w-full object-cover" muted playsInline />;
    }
    return <Poster ad={ad} />;
  }
  if (!trimmed) {
    return (
      <img
        src={mediaSrc(ad)}
        alt=""
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
        className="h-full w-full select-none object-fill"
      />
    );
  }
  const viewW = Math.max(1, (ad.width ?? 0) - crop.left - crop.right);
  const viewH = Math.max(1, (ad.height ?? 0) - crop.top - crop.bottom);
  return (
    <div className="h-full w-full overflow-hidden">
      <img
        src={mediaSrc(ad)}
        alt=""
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
        className="block max-w-none select-none"
        style={{
          width: `${((ad.width ?? 0) / viewW) * 100}%`,
          height: "auto",
          marginLeft: `${(-crop.left / viewW) * 100}%`,
          marginTop: `${(-crop.top / viewH) * 100}%`,
        }}
      />
    </div>
  );
}

export function InboxBrands({
  groups,
  marks,
  picked,
  selected,
  pending,
  serveMedia,
  busy,
  onMark,
  onPick,
  onToggleAd,
  onReview,
}: {
  groups: BrandGroup<Candidate>[];
  marks: Record<string, "allow" | "block" | undefined>;
  picked: string[];
  selected: string[];
  pending: boolean;
  serveMedia: boolean;
  busy: boolean;
  onMark: (key: string, mark: "allow" | "block") => void;
  onPick: (key: string, index: number, shift: boolean) => void;
  onToggleAd: (id: string, brandKey: string, index: number, shift: boolean) => void;
  onReview: (key: string) => void;
}) {
  const [open, setOpen] = useState<{ key: string; index: number } | null>(null);
  const openGroup = open ? groups.find((group) => group.key === open.key) : undefined;
  const openIndex = open && openGroup && open.index >= 0 && open.index < openGroup.items.length ? open.index : -1;
  const openCandidate = openIndex >= 0 && openGroup ? openGroup.items[openIndex] : undefined;
  const openAd = openCandidate ? preview(openCandidate) : null;
  if (!groups.length) return <p className="py-16 text-sm text-muted-foreground">Nothing in this queue.</p>;
  return (
    <div data-brand-grid className="brand-grid">
      {groups.map((group, index) => {
        const mark = marks[group.key];
        const chosen = picked.includes(group.key);
        return (
          <article
            key={group.key}
            data-brand={group.key}
            data-brand-mark={mark ?? ""}
            data-brand-picked={chosen}
            className="min-w-0 rounded-2xl bg-card p-2.5 ring-1 ring-foreground/10 data-[brand-mark=allow]:ring-2 data-[brand-mark=allow]:ring-emerald-400 data-[brand-mark=block]:ring-2 data-[brand-mark=block]:ring-red-500 data-[brand-picked=true]:ring-2 data-[brand-picked=true]:ring-foreground"
          >
            <div className="mb-2 flex items-center gap-2">
              <label className="flex min-w-0 items-center gap-2 text-sm font-medium tracking-tight">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-foreground"
                  checked={chosen}
                  readOnly
                  aria-label={`Select ${group.company}`}
                  onClick={(event) => {
                    event.preventDefault();
                    onPick(group.key, index, event.shiftKey);
                  }}
                />
                <span className="truncate">{group.company}</span>
              </label>
              <p className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
                {group.items.length}
                {" · "}
                {group.taste == null ? "no taste" : `taste ${group.taste.toFixed(2)}`}
              </p>
            </div>
            <div data-brand-strip className="mb-2 flex gap-2 overflow-x-auto pb-1">
              {group.items.map((candidate, adIndex) => {
                const marked = selected.includes(candidate.id);
                const ad = preview(candidate);
                return (
                  <div key={candidate.id} className="relative shrink-0" style={{ width: cardWidth(candidate), height: CARD_HEIGHT }}>
                    <button
                      type="button"
                      data-brand-card={candidate.id}
                      data-kept={marked}
                      aria-label={`Open ${candidate.company}`}
                      className="h-full w-full overflow-hidden rounded-xl bg-muted text-left ring-1 ring-foreground/10 data-[kept=true]:ring-2 data-[kept=true]:ring-emerald-400"
                      onClick={() => setOpen({ key: group.key, index: adIndex })}
                    >
                      <CroppedMedia ad={ad} serveMedia={serveMedia} />
                    </button>
                    {pending ? (
                      <button
                        type="button"
                        aria-pressed={marked}
                        aria-label={`Select ${candidate.hook || candidate.company}`}
                        data-ad-pick={marked}
                        className={`absolute top-2 right-2 grid size-7 place-items-center rounded-full text-white ${marked ? "bg-emerald-500" : "bg-foreground/75"}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleAd(candidate.id, group.key, adIndex, event.shiftKey);
                        }}
                      >
                        {marked ? <Check className="size-3.5" strokeWidth={2.5} /> : null}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant={mark === "allow" ? "default" : "outline"} disabled={busy} onClick={() => onMark(group.key, "allow")}>
                Allow brand
              </Button>
              <Button type="button" size="sm" variant={mark === "block" ? "default" : "outline"} disabled={busy} onClick={() => onMark(group.key, "block")}>
                Block brand
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => onReview(group.key)}>
                Review individually
              </Button>
            </div>
          </article>
        );
      })}
      <AdModal
        ad={openAd}
        index={openIndex}
        total={openGroup?.items.length ?? 0}
        serveMedia={serveMedia}
        canNext={openGroup != null && openIndex >= 0 && openIndex < openGroup.items.length - 1}
        onClose={() => setOpen(null)}
        onStep={(delta) => {
          if (!open || !openGroup) return;
          const next = open.index + delta;
          if (next >= 0 && next < openGroup.items.length) setOpen({ key: open.key, index: next });
        }}
      />
    </div>
  );
}
