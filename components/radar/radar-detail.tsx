"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon, RepeatIcon, SquareArrowUpRightIcon } from "@hugeicons/core-free-icons";
import { Button, IconButton } from "@wideset/react";
import { BrandMark } from "@/components/brand-mark";
import { hi } from "@/components/hugeicon";
import { platformLabel, radarImage } from "@/lib/radar/display";
import { formatLabel, type RadarAd } from "@/lib/radar/types";

const spring = { type: "spring" as const, visualDuration: 0.28, bounce: 0.1 };
const CloseIcon = hi(Cancel01Icon);
const SourceIcon = hi(SquareArrowUpRightIcon);
const RemixIcon = hi(RepeatIcon);
const PreviousIcon = hi(ArrowLeft01Icon);
const NextIcon = hi(ArrowRight01Icon);

type Row = { label: string; value: string };

function shortDate(value: string | null): string {
  if (!value) return "";
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) ? new Date(time).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
}

function statsFor(ad: RadarAd): Row[] {
  const stats: Row[] = [{ value: formatLabel(ad.format), label: "format" }];
  if (ad.runDays != null) stats.push({ value: `${ad.runDays} ${ad.runDays === 1 ? "day" : "days"}`, label: "running" });
  if (ad.isActive != null) stats.push({ value: ad.isActive ? "Running" : "Stopped", label: "status" });
  return stats.slice(0, 3);
}

function detailsFor(ad: RadarAd): Row[] {
  const countries = ad.impressionsByCountry.slice(0, 3).map((item) => `${item.country} ${item.share}`).join(", ");
  const rows: Row[] = [
    { label: "CTA", value: ad.cta?.trim() ?? "" },
    { label: "First seen", value: shortDate(ad.firstSeen) },
    { label: "Last seen", value: ad.isActive ? "" : shortDate(ad.lastSeen) },
    { label: "Impressions", value: ad.impressions ? `${ad.impressions} in the EU` : "" },
    { label: "Top countries", value: countries },
    { label: "Paid by", value: ad.payer && ad.payer !== ad.company ? ad.payer : "" },
    { label: "Targeting", value: ad.targeting.slice(0, 6).join(", ") },
  ];
  return rows.filter((row) => row.value);
}

export function RadarDetail({
  ad,
  index,
  count,
  allowGenerate,
  remixing,
  onClose,
  onStep,
  onRemix,
}: {
  ad: RadarAd | null;
  index: number;
  count: number;
  allowGenerate: boolean;
  remixing: boolean;
  onClose: () => void;
  onStep: (delta: number) => void;
  onRemix: (ad: RadarAd) => void;
}) {
  const reduce = useReducedMotion();
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setNatural(null);
    setFailed(false);
  }, [ad?.id]);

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

  const image = ad ? radarImage(ad, 960) : null;
  // The picture is on its way: a pulsing placeholder holds its place until it has loaded.
  const loading = Boolean(image && !failed && !natural);
  const ratio = natural ? natural.w / natural.h : ad?.width && ad?.height ? ad.width / ad.height : 1;
  const cardHeight = "min(calc(100vh - 8rem), 46rem)";
  const mediaWidth = `min(calc(${cardHeight} * ${ratio}), calc(100vw - var(--detail-panel) - 12rem))`;
  const headline = ad?.headline?.trim() || "";
  const intro = ad?.introText?.trim() || "";
  const title = headline || intro || ad?.company || "";
  const stats = ad ? statsFor(ad) : [];
  const details = ad ? detailsFor(ad) : [];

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
              <IconButton icon={PreviousIcon} aria-label="Previous" size="md" preset="filled" variant="secondary" className="rounded-ws-control-full" onClick={() => onStep(-1)} disabled={index <= 0} />
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="radar-detail-title"
                className="relative flex overflow-hidden rounded-ws-container-xl bg-ws-static-container text-ws-static-strong shadow-xl"
                style={{ height: cardHeight }}
              >
                <div className="grid shrink-0 place-items-center bg-ws-static-background" style={{ width: mediaWidth }} aria-busy={loading || undefined}>
                  <div className="relative max-h-full w-full overflow-hidden" style={{ aspectRatio: ratio }}>
                    {loading ? (
                      <div role="status" className="absolute inset-0 grid place-items-center bg-ws-static-background">
                        <span className="size-ws-14 animate-spin rounded-ws-control-full adkin-spinner motion-reduce:animate-none" />
                        <span className="sr-only">Loading the ad</span>
                      </div>
                    ) : null}
                    {image && !failed ? (
                      <img
                        key={image}
                        src={image}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className={`hdr-limit block h-full w-full select-none object-contain transition-opacity duration-200 motion-reduce:transition-none ${loading ? "opacity-0" : "opacity-100"}`}
                        onError={() => setFailed(true)}
                        onLoad={(event) => {
                          const el = event.currentTarget;
                          if (el.naturalWidth && el.naturalHeight) setNatural({ w: el.naturalWidth, h: el.naturalHeight });
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center p-ws-14">
                        <p className="typography-title-md text-ws-static-strong">{title}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex w-(--detail-panel) shrink-0 flex-col">
                  <div className="flex min-h-0 flex-1 flex-col gap-ws-12 overflow-y-auto p-ws-14">
                    <div className="detail-head flex items-start gap-ws-7">
                      <div className="flex min-w-0 flex-1 items-center gap-ws-5 pt-ws-4">
                        <BrandMark company={ad.company} />
                        <p className="typography-body-md truncate">
                          <span className="text-ws-static-strong">{ad.company}</span>
                          <span className="text-ws-static-subtle">{` · ${platformLabel(ad.platform)} ad`}</span>
                        </p>
                      </div>
                      <IconButton icon={CloseIcon} aria-label="Close" size="sm" preset="ghost" variant="secondary" className="close-x" onClick={onClose} />
                    </div>

                    <h2 id="radar-detail-title" className={headline ? "typography-title-sm text-ws-static-strong" : "typography-subtitle-md whitespace-pre-line text-ws-static-strong"}>{title}</h2>

                    {stats.length ? (
                      <dl className="grid grid-cols-3 gap-ws-9">
                        {stats.map((stat) => (
                          <div key={stat.label} className="flex min-w-0 flex-col gap-ws-2">
                            <dd className="typography-subtitle-md truncate text-ws-static-strong">{stat.value}</dd>
                            <dt className="typography-body-sm order-last text-ws-static-subtle">{stat.label}</dt>
                          </div>
                        ))}
                      </dl>
                    ) : null}

                    {headline && intro ? (
                      <p className="typography-body-md whitespace-pre-line text-ws-static-base">{intro}</p>
                    ) : null}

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

                    <div className="flex flex-col gap-ws-3 rounded-ws-control-lg bg-ws-static-background p-ws-9">
                      <p className="typography-label-md text-ws-static-strong">What Remix does</p>
                      <p className="typography-body-sm text-ws-static-base">
                        {allowGenerate
                          ? `We take only how this ad is built: its type, hook and layout. Its words, numbers, logo and images stay out. Then we write and design it for your brand.`
                          : "Remix takes only how this ad is built and makes it for your brand. It comes with Pro."}
                      </p>
                    </div>
                  </div>

                  <div className="detail-foot flex items-center gap-ws-5 border-t border-ws-static-subtle px-ws-14 py-ws-9">
                    {allowGenerate ? (
                      <Button type="button" size="md" preset="filled" variant="primary" className="flex-1" disabled={remixing} onClick={() => onRemix(ad)}>
                        <Button.Icon icon={RemixIcon} />
                        {remixing ? "Reading its structure…" : "Remix"}
                      </Button>
                    ) : (
                      <Button asChild size="md" preset="filled" variant="primary" className="flex-1">
                        <Link href="/account">
                          <Button.Icon icon={RemixIcon} />
                          Remix with Pro
                        </Link>
                      </Button>
                    )}
                    {ad.adLibraryUrl ? (
                      <IconButton
                        asChild
                        icon={SourceIcon}
                        aria-label={`Open in ${platformLabel(ad.platform)} Ad Library`}
                        title={`Open in ${platformLabel(ad.platform)} Ad Library`}
                        size="md"
                        preset="border"
                        variant="secondary"
                      >
                        <a href={ad.adLibraryUrl} target="_blank" rel="noreferrer" />
                      </IconButton>
                    ) : null}
                  </div>
                </div>
              </div>
              <IconButton icon={NextIcon} aria-label="Next" size="md" preset="filled" variant="secondary" className="rounded-ws-control-full" onClick={() => onStep(1)} disabled={index < 0 || index >= count - 1} />
            </motion.div>
          </div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
