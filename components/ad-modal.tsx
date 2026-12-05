"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Creative } from "@/components/creative";
import { ReferenceButton } from "@/components/references";
import { Badge, Button } from "@/components/primitives";
import { creativeRatio } from "@/lib/feed";
import { archetypeLabel, ARCHETYPE_FULL, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

const spring = { type: "spring" as const, visualDuration: 0.28, bounce: 0.1 };

export function AdModal({
  ad,
  index,
  total,
  serveMedia,
  canNext,
  onClose,
  onStep,
}: {
  ad: Ad | null;
  index: number;
  total: number;
  serveMedia: boolean;
  canNext: boolean;
  onClose: () => void;
  onStep: (delta: number) => void;
}) {
  const reduce = useReducedMotion();
  const share = !reduce;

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

  const fade = {
    hidden: { opacity: reduce ? 1 : 0, y: reduce ? 0 : 6 },
    show: { opacity: 1, y: 0, transition: reduce ? { duration: 0 } : spring },
  };
  const industry = ad?.industryCode ? valueLabel("industry_code", ad.industryCode) : (ad?.industry?.trim() || "");
  const source = ad?.sourceUrl || ad?.adPlatformUrl;
  const ratio = ad ? creativeRatio(ad) : 1;
  const hasHook = Boolean(ad?.hook?.trim());

  return (
    <>
      <AnimatePresence>
        {ad ? (
          <motion.button
            key="ad-backdrop"
            type="button"
            aria-label="Close"
            className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.16 }}
            onClick={onClose}
          />
        ) : null}
      </AnimatePresence>
      {ad ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="ad-modal-title">
          <article className="pointer-events-auto flex w-fit max-w-[min(92vw,960px)] flex-col">
            <motion.div
              layoutId={share ? `ad-thumb-${ad.id}` : undefined}
              className="overflow-hidden rounded-xl"
              style={{ aspectRatio: ratio, width: `min(92vw, 960px, calc(72vh * ${ratio}))` }}
              transition={{ layout: spring }}
            >
              {ad.mediaType === "video" && ad.storageKey && (serveMedia || ad.mediaAvailable) ? (
                <video
                  key={ad.storageKey}
                  src={mediaSrc(ad)}
                      className="hdr-limit h-full w-full object-cover"
                  autoPlay
                  muted
                  controls
                  playsInline
                />
              ) : (
                    <Creative ad={ad} serveMedia={serveMedia} fit="cover" />
              )}
            </motion.div>
            <motion.div
              key={ad.id}
              className="mt-3 w-full rounded-xl bg-card p-3 text-card-foreground"
              initial="hidden"
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: reduce ? 0 : 0.025, delayChildren: 0 } },
              }}
            >
              <motion.div variants={fade} className="flex items-start justify-between gap-3">
                <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
                  {ad.company} · <span title={valueTitle("platform", ad.platform)}>{valueLabel("platform", ad.platform)}</span> · <span title={valueTitle("format", ad.format)}>{valueLabel("format", ad.format)}</span>
                </p>
                <Button type="button" variant="secondary" size="sm" data-close-detail onClick={onClose} aria-label="Close">
                  Close
                </Button>
              </motion.div>
              <motion.h2 id="ad-modal-title" variants={fade} className="mt-1 font-serif text-2xl leading-none tracking-tight">
                {hasHook ? ad.hook : ad.company}
              </motion.h2>
              <motion.div variants={fade} className="mt-2 flex flex-wrap gap-1.5">
                {ad.archetypeNo != null ? <Badge variant="secondary" title={ARCHETYPE_FULL[ad.archetypeNo]}>{archetypeLabel(ad.archetypeNo)}</Badge> : null}
                {ad.hookType ? <Badge variant="secondary" title={valueTitle("hook_type", ad.hookType)}>{valueLabel("hook_type", ad.hookType)}</Badge> : null}
                {industry ? <Badge variant="outline" title={ad.industryCode ? valueTitle("industry_code", ad.industryCode) : industry}>{industry}</Badge> : null}
                {ad.visualTags.map((tag) => <Badge key={tag} variant="secondary" title={valueTitle("visual_tags", tag)}>{valueLabel("visual_tags", tag)}</Badge>)}
                {!ad.visualTags.length && ad.visualElements ? <Badge variant="secondary" title={ad.visualElements}>{ad.visualElements}</Badge> : null}
              </motion.div>
              {ad.introText ? <motion.p variants={fade} className="mt-2 line-clamp-3 text-sm leading-snug">{ad.introText}</motion.p> : null}
              <motion.div variants={fade} className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => onStep(-1)} disabled={index <= 0}>Previous</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => onStep(1)} disabled={!canNext}>Next</Button>
                <span className="text-xs text-muted-foreground">{index >= 0 ? `${index + 1} of ${total}` : ""}</span>
                <ReferenceButton reference={{ id: ad.id, company: ad.company, hook: ad.hook, archetypeNo: ad.archetypeNo, hookType: ad.hookType, layout: ad.layout }} />
                {source ? <a className="text-xs underline" href={source} target="_blank" rel="noreferrer">Source</a> : null}
              </motion.div>
            </motion.div>
          </article>
        </div>
      ) : null}
    </>
  );
}

export function mediaSrc(ad: Ad): string {
  return `/api/media/${encodeURIComponent(ad.storageKey || "")}`;
}
