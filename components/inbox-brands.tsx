"use client";

import { Creative } from "@/components/creative";
import { Button } from "@/components/primitives";
import type { BrandGroup } from "@/lib/brand-groups";
import type { Candidate } from "@/lib/candidates";
import { creativeRatio } from "@/lib/feed";
import type { Ad } from "@/lib/types";
import { normalizeAd } from "@/lib/validate";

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
    hook: candidate.hook,
    source: "ad-scout",
    sourceOrigin: candidate.platform === "Meta" ? "meta_ad_library" : "linkedin_ad_library",
    dateAdded: "2026-12-04",
  });
}

export function InboxBrands({
  groups,
  marks,
  serveMedia,
  busy,
  onMark,
  onReview,
}: {
  groups: BrandGroup<Candidate>[];
  marks: Record<string, "allow" | "block" | undefined>;
  serveMedia: boolean;
  busy: boolean;
  onMark: (key: string, mark: "allow" | "block") => void;
  onReview: (key: string) => void;
}) {
  if (!groups.length) return <p className="py-16 text-sm text-muted-foreground">Nothing in this queue.</p>;
  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => {
        const mark = marks[group.key];
        const extra = Math.max(group.items.length - 8, 0);
        return (
          <article
            key={group.key}
            data-brand={group.key}
            data-brand-mark={mark ?? ""}
            className="rounded-2xl bg-card p-3 ring-1 ring-foreground/10 data-[brand-mark=allow]:ring-2 data-[brand-mark=allow]:ring-emerald-400 data-[brand-mark=block]:ring-2 data-[brand-mark=block]:ring-red-500"
          >
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium tracking-tight">{group.company}</h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {group.items.length} pending
                {" · "}
                Taste {group.taste == null ? "none" : group.taste.toFixed(2)}
              </p>
            </div>
            <div className="mb-3 flex items-end gap-2 overflow-hidden">
              {group.items.slice(0, 8).map((candidate) => (
                <div
                  key={candidate.id}
                  className="relative h-24 w-16 shrink-0 overflow-hidden rounded-md bg-muted"
                  style={{ aspectRatio: candidate.width && candidate.height ? candidate.width / candidate.height : creativeRatio({ format: candidate.format, mediaType: candidate.media_type }) }}
                >
                  <Creative ad={preview(candidate)} serveMedia={serveMedia} fit="cover" frameClass="h-full w-full" />
                </div>
              ))}
              {extra ? <span className="text-xs text-muted-foreground">+{extra}</span> : null}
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
    </div>
  );
}
