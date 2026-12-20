"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft01Icon, ArrowRight01Icon, Bookmark01Icon, BookmarkCheck01Icon, Cancel01Icon, Delete02Icon, RepeatIcon, SquareArrowUpRightIcon } from "@hugeicons/core-free-icons";
import { Button, IconButton } from "@wideset/react";
import { hi } from "@/components/hugeicon";
import { BrandMark } from "@/components/brand-mark";
import { ClassificationEditor } from "@/components/classification-editor";
import { Poster } from "@/components/poster";
import { attachReference } from "@/components/generate-prompt";
import { creativeRatio } from "@/lib/feed";
import { toggleShortlist, useShortlisted } from "@/lib/shortlist";
import { archetypeLabel, ARCHETYPE_FULL, ARCHETYPE_NOTE, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

const spring = { type: "spring" as const, visualDuration: 0.28, bounce: 0.1 };
const SaveIcon = hi(Bookmark01Icon);
const SavedIcon = hi(BookmarkCheck01Icon);
const SourceIcon = hi(SquareArrowUpRightIcon);
const SimilarIcon = hi(RepeatIcon);
const RemoveIcon = hi(Delete02Icon);
const CloseIcon = hi(Cancel01Icon);
const PreviousIcon = hi(ArrowLeft01Icon);
const NextIcon = hi(ArrowRight01Icon);

export function mediaSrc(ad: Ad): string {
  return `/api/media/${encodeURIComponent(ad.storageKey || "")}`;
}

type Detail = { label: string; value: string; title?: string };

function labels(facet: string, codes: (string | null | undefined)[] | null | undefined): string {
  return (Array.isArray(codes) ? codes : [])
    .filter((code): code is string => Boolean(code))
    .map((code) => valueLabel(facet, code))
    .filter((label) => label.trim().toLowerCase() !== "none")
    .join(", ");
}

/** The three headline facts: what kind of ad, how it opens, what it is. */
function statsFor(ad: Ad): Detail[] {
  const stats: Detail[] = [];
  if (ad.archetypeNo != null) stats.push({ value: archetypeLabel(ad.archetypeNo), label: "ad type", title: ARCHETYPE_NOTE[ad.archetypeNo] ?? ARCHETYPE_FULL[ad.archetypeNo] });
  if (ad.hookType) stats.push({ value: valueLabel("hook_type", ad.hookType), label: "hook", title: valueTitle("hook_type", ad.hookType) });
  stats.push({ value: valueLabel("format", ad.format), label: ad.mediaType === "video" && ad.durationS ? `${Math.round(ad.durationS)} s video` : "format", title: valueTitle("format", ad.format) });
  return stats;
}

/** The library's tags for this ad, only the ones it has. */
function detailsFor(ad: Ad): Detail[] {
  const rows: Detail[] = [
    { label: "Offer", value: labels("offer_type", [ad.offerType]) },
    { label: "Funnel", value: labels("funnel_stage", [ad.funnelStage]) },
    { label: "CTA", value: ad.cta?.trim() ? ad.cta.trim() : labels("cta_type", [ad.ctaType]) },
    { label: "Industry", value: ad.industryCode ? valueLabel("industry_code", ad.industryCode) : ad.industry?.trim() ?? "" },
    { label: "Audience", value: labels("persona_tags", ad.personaTags) },
    { label: "Proof", value: labels("proof_tags", ad.proofTags) },
    { label: "Tone", value: labels("tone_tags", ad.toneTags) },
    { label: "Layout", value: labels("layout", [ad.layout]) },
  ];
  return rows.filter((row) => row.value);
}

function insets(ad: Ad) {
  return {
    top: ad.cropTop ?? 0,
    right: ad.cropRight ?? 0,
    bottom: ad.cropBottom ?? 0,
    left: ad.cropLeft ?? 0,
  };
}

export function AdModal({
  ad,
  index,
  serveMedia,
  allowSimilar = true,
  allowGenerate = false,
  canNext,
  removing = false,
  onClose,
  onStep,
  onRemove,
  canEdit = false,
  onClassified,
}: {
  ad: Ad | null;
  index: number;
  total: number;
  serveMedia: boolean;
  allowSimilar?: boolean;
  allowGenerate?: boolean;
  canNext: boolean;
  removing?: boolean;
  onClose: () => void;
  onStep: (delta: number) => void;
  onRemove?: (ad: Ad) => void;
  canEdit?: boolean;
  onClassified?: (ad: Ad) => void;
}) {
  const reduce = useReducedMotion();
  const saved = useShortlisted(ad?.id ?? "");
  const [mediaHeight, setMediaHeight] = useState(0);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const watchMedia = (node: HTMLElement | null) => {
    observer.current?.disconnect();
    if (!node) return;
    const read = () => setMediaHeight(node.getBoundingClientRect().height);
    read();
    observer.current = new ResizeObserver(read);
    observer.current.observe(node);
  };

  useEffect(() => {
    if (!ad) return;
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onStep(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onStep(-1);
      }
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [ad, onClose, onStep]);

  useEffect(() => {
    setNatural(null);
  }, [ad?.id]);

  // TEMPORARY diagnostics: why the detail does not show for some people. Remove once found.
  useEffect(() => {
    if (!ad) return;
    const send = (kind: string, extra: Record<string, unknown> = {}) => {
      const dialog = document.querySelector<HTMLElement>("[role=dialog].ad-detail");
      const chain: string[] = [];
      for (let node: HTMLElement | null = dialog; node && chain.length < 5; node = node.parentElement) {
        const style = getComputedStyle(node);
        chain.push(`${node.tagName}:${style.opacity}:${style.transform}:${style.display}:${style.visibility}`);
      }
      const rect = dialog?.getBoundingClientRect();
      const body = JSON.stringify({
        kind,
        id: ad.id,
        url: location.pathname + location.search,
        viewport: [innerWidth, innerHeight],
        dialog: rect ? [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)] : null,
        chain,
        panel: getComputedStyle(document.documentElement).getPropertyValue("--ad-detail-panel"),
        media: [ad.mediaType, ad.width, ad.height, ad.storageKey ? "file" : "none"],
        ua: navigator.userAgent,
        ...extra,
      });
      fetch("/api/client-log", { method: "POST", body, keepalive: true }).catch(() => {});
    };
    const onError = (event: ErrorEvent) => send("error", { message: String(event.message), stack: String(event.error?.stack ?? "").slice(0, 1200) });
    const onRejection = (event: PromiseRejectionEvent) => send("rejection", { message: String(event.reason?.message ?? event.reason).slice(0, 600) });
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    const first = window.setTimeout(() => send("open+1s"), 1000);
    const second = window.setTimeout(() => send("open+4s"), 4000);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, [ad]);

  const showFile = Boolean(ad?.storageKey && (serveMedia || ad?.mediaAvailable));
  const source = ad?.sourceUrl || ad?.adPlatformUrl;
  const stats = ad ? statsFor(ad) : [];
  const details = ad ? detailsFor(ad) : [];
  const crop = ad ? insets(ad) : { top: 0, right: 0, bottom: 0, left: 0 };
  const trimmed = crop.top + crop.right + crop.bottom + crop.left > 0;
  const storedW = ad?.width && ad?.height ? Math.max(1, ad.width - crop.left - crop.right) : null;
  const storedH = ad?.width && ad?.height ? Math.max(1, ad.height - crop.top - crop.bottom) : null;
  const ratio = natural
    ? natural.w / natural.h
    : storedW && storedH
      ? storedW / storedH
      : ad
        ? creativeRatio(ad)
        : 1;
  // The card is as tall as the window allows; the media column takes the ad's own shape at that height.
  const cardHeight = "min(calc(100vh - 8rem), 46rem)";
  const mediaWidth = `min(calc(${cardHeight} * ${ratio}), calc(100vw - var(--ad-detail-panel) - 12rem))`;
  const platform = ad ? valueLabel("platform", ad.platform) : "";
  const title = ad ? ad.hook?.trim() || (ad.archetypeNo != null ? ARCHETYPE_FULL[ad.archetypeNo] : "") || ad.company : "";
  const kind = ad?.archetypeNo != null ? archetypeLabel(ad.archetypeNo).toLowerCase() : "";
  const hook = ad?.hookType ? valueLabel("hook_type", ad.hookType).toLowerCase() : "";

  return (
    <AnimatePresence>
      {ad ? (
        <div key={ad.id} className="fixed inset-0 z-50">
          <motion.button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-foreground/40 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.16 }}
            onClick={onClose}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-ws-14">
            <motion.div
              className="pointer-events-auto flex items-center gap-ws-7"
              initial={reduce ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
              transition={reduce ? { duration: 0 } : spring}
            >
              <IconButton
                icon={PreviousIcon}
                aria-label="Previous"
                size="md"
                preset="filled"
                variant="secondary"
                className="rounded-ws-control-full"
                onClick={() => onStep(-1)}
                disabled={index <= 0}
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="ad-modal-title"
                className="ad-detail relative flex overflow-hidden rounded-ws-container-xl bg-ws-static-container text-ws-static-strong shadow-xl"
                style={{ height: cardHeight }}
              >
                <div className="grid shrink-0 place-items-center bg-ws-static-background" style={{ width: mediaWidth }}>
                  <div ref={watchMedia} className="max-h-full w-full overflow-hidden" style={{ aspectRatio: ratio }}>
                    {showFile && ad.mediaType === "video" ? (
                      <video
                        key={ad.storageKey}
                        src={mediaSrc(ad)}
                        draggable={false}
                        onContextMenu={(event) => event.preventDefault()}
                        onDragStart={(event) => event.preventDefault()}
                        className="hdr-limit block h-full w-full select-none"
                        style={{ objectFit: "fill" }}
                        autoPlay
                        muted
                        controls
                        playsInline
                        onLoadedMetadata={(event) => {
                          const el = event.currentTarget;
                          if (el.videoWidth && el.videoHeight) setNatural({ w: el.videoWidth, h: el.videoHeight });
                        }}
                      />
                    ) : null}
                    {showFile && ad.mediaType !== "video" && !trimmed ? (
                      <img
                        key={ad.storageKey}
                        src={mediaSrc(ad)}
                        alt=""
                        draggable={false}
                        onContextMenu={(event) => event.preventDefault()}
                        onDragStart={(event) => event.preventDefault()}
                        className="hdr-limit block h-full w-full select-none"
                        style={{ objectFit: "fill" }}
                        onLoad={(event) => {
                          const el = event.currentTarget;
                          if (el.naturalWidth && el.naturalHeight) setNatural({ w: el.naturalWidth, h: el.naturalHeight });
                        }}
                      />
                    ) : null}
                    {showFile && ad.mediaType !== "video" && trimmed && ad.width && ad.height ? (
                      <TrimmedImage ad={ad} crop={crop} />
                    ) : null}
                    {!showFile ? <Poster ad={ad} /> : null}
                  </div>
                </div>

                <div className="flex w-(--ad-detail-panel) shrink-0 flex-col">
                  <div className="flex min-h-0 flex-1 flex-col gap-ws-12 overflow-y-auto p-ws-14">
                    <div className="flex items-start gap-ws-7">
                      <div className="flex min-w-0 flex-1 items-center gap-ws-5 pt-ws-4">
                        <BrandMark company={ad.company} />
                        <p className="typography-body-md truncate">
                          <span className="text-ws-static-strong">{ad.company}</span>
                          <span className="text-ws-static-subtle">{` · ${platform} ad`}</span>
                        </p>
                      </div>
                      <IconButton icon={CloseIcon} aria-label="Close" data-close-detail size="sm" preset="border" variant="secondary" className="rounded-ws-control-full" onClick={onClose} />
                    </div>

                    <h2 id="ad-modal-title" className="typography-title-sm text-ws-static-strong">{title}</h2>

                    <dl className="grid grid-cols-3 gap-ws-9">
                      {stats.map((stat) => (
                        <div key={stat.label} className="flex min-w-0 flex-col gap-ws-2" title={stat.title}>
                          <dd className="typography-subtitle-md truncate text-ws-static-strong">{stat.value}</dd>
                          <dt className="typography-body-sm order-last text-ws-static-subtle">{stat.label}</dt>
                        </div>
                      ))}
                    </dl>

                    {details.length ? (
                      <dl className="grid grid-cols-[auto_1fr] gap-x-ws-12 gap-y-ws-5">
                        {details.map((row) => (
                          <div key={row.label} className="contents">
                            <dt className="typography-body-md text-ws-static-subtle">{row.label}</dt>
                            <dd className="typography-body-md text-ws-static-strong">{row.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}

                    {allowSimilar || allowGenerate ? (
                      <div className="flex flex-col gap-ws-3 rounded-ws-control-lg bg-ws-static-background p-ws-9">
                        <p className="typography-label-md text-ws-static-strong">What Remix does</p>
                        <p className="typography-body-sm text-ws-static-base">
                          {`We keep this ad's structure${kind ? ` (${kind})` : ""}${hook ? ` and its ${hook} hook` : ""}, then write and design it for your brand. You see it before anything goes out.`}
                        </p>
                      </div>
                    ) : null}

                    {canEdit ? <ClassificationEditor ad={ad} onSaved={onClassified} /> : null}
                  </div>

                  <div className="flex items-center gap-ws-5 border-t border-ws-static-subtle px-ws-14 py-ws-12">
                    {allowSimilar || allowGenerate ? (
                      <Button
                        type="button"
                        data-create-similar
                        size="lg"
                        preset="filled"
                        variant="primary"
                        className="flex-1"
                        onClick={() => {
                          attachReference(ad);
                          onClose();
                        }}
                      >
                        <Button.Icon icon={SimilarIcon} />
                        Remix
                      </Button>
                    ) : null}
                    {source ? (
                      <IconButton
                        asChild
                        icon={SourceIcon}
                        aria-label={`Open on ${platform === "other" ? "source" : platform}`}
                        title={`Open on ${platform === "other" ? "source" : platform}`}
                        size="lg"
                        preset="border"
                        variant="secondary"
                      >
                        <a href={source} target="_blank" rel="noreferrer" />
                      </IconButton>
                    ) : null}
                    <IconButton
                      icon={saved ? SavedIcon : SaveIcon}
                      aria-pressed={saved}
                      aria-label={saved ? "Saved" : "Save"}
                      title={saved ? "Saved" : "Save"}
                      size="lg"
                      preset="border"
                      variant="secondary"
                      onClick={() => toggleShortlist(ad.id)}
                    />
                    {onRemove && ad.reviewStatus !== "rejected" ? (
                      <IconButton
                        icon={RemoveIcon}
                        data-remove-one
                        aria-label="Remove from library"
                        title="Remove from library"
                        disabled={removing}
                        size="lg"
                        preset="ghost"
                        variant="danger"
                        onClick={() => onRemove(ad)}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
              <IconButton
                icon={NextIcon}
                aria-label="Next"
                size="md"
                preset="filled"
                variant="secondary"
                className="rounded-ws-control-full"
                onClick={() => onStep(1)}
                disabled={!canNext}
              />
            </motion.div>
          </div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

function TrimmedImage({ ad, crop }: { ad: Ad; crop: { top: number; right: number; bottom: number; left: number } }) {
  const fullW = ad.width ?? 0;
  const fullH = ad.height ?? 0;
  const viewW = Math.max(1, fullW - crop.left - crop.right);
  const viewH = Math.max(1, fullH - crop.top - crop.bottom);
  return (
    <div className="h-full w-full overflow-hidden">
      <img
        src={mediaSrc(ad)}
        alt=""
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
        className="hdr-limit block max-w-none select-none"
        style={{
          width: `${(fullW / viewW) * 100}%`,
          height: "auto",
          marginLeft: `${(-crop.left / viewW) * 100}%`,
          marginTop: `${(-crop.top / viewH) * 100}%`,
        }}
      />
    </div>
  );
}
