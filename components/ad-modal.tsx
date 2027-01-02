"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft01Icon, ArrowRight01Icon, Bookmark01Icon, Cancel01Icon, Delete02Icon, PencilEdit02Icon, RepeatIcon, SquareArrowUpRightIcon } from "@hugeicons/core-free-icons";
import { Button, IconButton } from "@wideset/react";
import { hi } from "@/components/hugeicon";
import { BookmarkSolid, solidIcon } from "@/components/side-icons";
import { BrandMark, brandSite } from "@/components/brand-mark";
import { RefThumb } from "@/components/ref-thumb";
import { ClassificationEditor } from "@/components/classification-editor";
import { Poster } from "@/components/poster";
import { remix } from "@/lib/ask/runs";
import { brandName } from "@/lib/brands";
import { stageOf } from "@/lib/company-stage";
import { creativeRatio } from "@/lib/feed";
import { toggleShortlist, useShortlisted } from "@/lib/shortlist";
import { archetypeLabel, ARCHETYPE_FULL, ARCHETYPE_NOTE, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";
import { previewSrc } from "@/lib/preview";

const spring = { type: "spring" as const, visualDuration: 0.28, bounce: 0.1 };
const SaveIcon = hi(Bookmark01Icon);
const SavedIcon = solidIcon(BookmarkSolid);
const SourceIcon = hi(SquareArrowUpRightIcon);
const SimilarIcon = hi(RepeatIcon);
const RemoveIcon = hi(Delete02Icon);
const CloseIcon = hi(Cancel01Icon);
const EditIcon = hi(PencilEdit02Icon);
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

/** How many of the brand's ads stand under the open one at once; more than that and the row moves with it. */
const RAIL = 11;

/**
 * An ad opened large (after saas.design's ad view, the model Robin gave on 2 Jan 2027): the ad on the left as big as the
 * window allows, under it the brand's other ads, and on the right one panel from top to bottom with the brand, then the
 * ad, then Remix. Previous and next move through the ads of this brand, not through the grid behind.
 */
export function AdModal({
  ad,
  siblings,
  serveMedia,
  allowSimilar = true,
  allowGenerate = false,
  removing = false,
  onClose,
  onOpen,
  onExplore,
  onRemove,
  canEdit = false,
  onClassified,
}: {
  ad: Ad | null;
  /** The brand's ads, the open one among them. */
  siblings: Ad[];
  serveMedia: boolean;
  allowSimilar?: boolean;
  allowGenerate?: boolean;
  removing?: boolean;
  onClose: () => void;
  onOpen: (ad: Ad) => void;
  /** Shows all of the brand's ads in the library. */
  onExplore?: (brand: string) => void;
  onRemove?: (ad: Ad) => void;
  canEdit?: boolean;
  onClassified?: (ad: Ad) => void;
}) {
  const reduce = useReducedMotion();
  const saved = useShortlisted(ad?.id ?? "");
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const list = useMemo(() => (ad ? (siblings.some((item) => item.id === ad.id) ? siblings : [ad, ...siblings]) : []), [ad, siblings]);
  const at = ad ? list.findIndex((item) => item.id === ad.id) : -1;
  const step = (delta: number) => {
    const next = list[at + delta];
    if (next) onOpen(next);
  };
  const stepRef = useRef(step);
  stepRef.current = step;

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
        stepRef.current(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepRef.current(-1);
      }
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [ad, onClose]);

  useEffect(() => {
    setNatural(null);
    setEditing(false);
  }, [ad?.id]);

  const showFile = Boolean(ad?.storageKey && (serveMedia || ad?.mediaAvailable));
  const source = ad?.sourceUrl || ad?.adPlatformUrl;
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
  const platform = ad ? valueLabel("platform", ad.platform) : "";
  const title = ad ? ad.hook?.trim() || (ad.archetypeNo != null ? ARCHETYPE_FULL[ad.archetypeNo] : "") || ad.company : "";
  const intro = ad?.introText?.trim() && ad.introText.trim() !== title ? ad.introText.trim() : "";
  const kind = ad?.archetypeNo != null ? archetypeLabel(ad.archetypeNo).toLowerCase() : "";
  const hook = ad?.hookType ? valueLabel("hook_type", ad.hookType).toLowerCase() : "";
  const brand = ad ? brandName(ad.company) : "";
  const site = ad ? brandSite(ad.company) : null;
  const industry = ad ? commonest(list.map((item) => item.industryCode)) ?? ad.industryCode : null;
  const stage = ad ? ad.advertiserStage ?? stageOf(ad.company) : null;
  const about: Detail[] = ad ? [
    { label: "Industry", value: industry ? valueLabel("industry_code", industry) : ad.industry?.trim() ?? "" },
    { label: "Stage", value: stage && stage !== "unknown" ? valueLabel("advertiser_stage", stage) : "", title: stage ? valueTitle("advertiser_stage", stage) : undefined },
    { label: "Ads", value: `${list.length} in the library` },
  ].filter((row) => row.value) : [];
  const facts: Detail[] = ad ? [
    ...statsFor(ad).map((stat) => ({ label: stat.label === "ad type" ? "Ad type" : stat.label === "hook" ? "Hook" : "Format", value: stat.label.endsWith("video") ? `${stat.value}, ${stat.label.replace(" video", "")}` : stat.value, title: stat.title })),
    { label: "Platform", value: platform === "other" ? "" : platform },
    ...detailsFor(ad).filter((row) => row.label !== "Industry"),
  ].filter((row) => row.value) : [];
  // The row under the ad holds a window of the brand's ads, moved so the open one stays in it.
  const from = Math.max(0, Math.min(at - Math.floor(RAIL / 2), list.length - RAIL));
  const rail = list.slice(from, from + RAIL);

  return (
    <AnimatePresence>
      {ad ? (
        <div key="ad-detail" className="ad-detail">
          <motion.button
            type="button"
            aria-label="Close"
            className="ad-detail-veil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.16 }}
            onClick={onClose}
          />
          <motion.div
            className="ad-detail-frame"
            initial={reduce ? false : { opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
            transition={reduce ? { duration: 0 } : spring}
          >
            <div className="ad-detail-stage">
              <IconButton icon={CloseIcon} aria-label="Close" data-close-detail size="md" preset="filled" variant="secondary" className="ad-detail-round ad-detail-close" onClick={onClose} />
              <div className="ad-detail-media">
                <div key={ad.id} className="ad-detail-ad" style={{ "--ratio": ratio, aspectRatio: ratio } as CSSProperties}>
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
              {list.length > 1 ? (
                <div className="ad-detail-rail">
                  <IconButton icon={PreviousIcon} aria-label="Previous ad of this brand" size="md" preset="filled" variant="secondary" className="ad-detail-round" onClick={() => step(-1)} disabled={at <= 0} />
                  <ul className="ad-detail-thumbs" aria-label={`Other ads of ${brand}`}>
                    {rail.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-label={item.id === ad.id ? "This ad" : cardTitle(item)}
                          aria-current={item.id === ad.id ? "true" : undefined}
                          className="ad-detail-thumb"
                          onClick={() => { if (item.id !== ad.id) onOpen(item); }}
                        >
                          {item.storageKey && (serveMedia || item.mediaAvailable)
                            ? <RefThumb src={previewSrc(item.storageKey)} company={item.company} className="ad-detail-thumb-image" />
                            : <span className="ad-detail-thumb-blank">{cardTitle(item).slice(0, 18)}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <IconButton icon={NextIcon} aria-label="Next ad of this brand" size="md" preset="filled" variant="secondary" className="ad-detail-round" onClick={() => step(1)} disabled={at >= list.length - 1} />
                </div>
              ) : null}
            </div>

            <aside role="dialog" aria-modal="true" aria-labelledby="detail-title" className="ad-detail-panel">
              <div className="ad-detail-scroll">
                <section className="ad-detail-block" aria-label="Brand">
                  <div className="ad-detail-brand">
                    <BrandMark company={ad.company} size="app" />
                    <p className="ad-detail-name" title={ad.company}>{brand}</p>
                    {canEdit ? (
                      <IconButton
                        icon={EditIcon}
                        aria-label={editing ? "Hide classification" : "Correct classification"}
                        aria-pressed={editing}
                        size="sm"
                        preset={editing ? "filled" : "ghost"}
                        variant="secondary"
                        onClick={() => setEditing((current) => !current)}
                      />
                    ) : null}
                  </div>
                  <dl className="ad-detail-rows">
                    {about.map((row) => (
                      <div key={row.label} title={row.title}>
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                    {site ? (
                      <div>
                        <dt>Website</dt>
                        <dd><a href={`https://${site}`} target="_blank" rel="noreferrer">{site}</a></dd>
                      </div>
                    ) : null}
                  </dl>
                  {onExplore && list.length > 1 ? (
                    <Button type="button" size="sm" preset="border" variant="secondary" className="ad-detail-explore" onClick={() => onExplore(brand)}>Explore brand</Button>
                  ) : null}
                </section>

                <section className="ad-detail-block" aria-label="This ad">
                  <div>
                    <h2 id="detail-title" className="ad-detail-title">{title}</h2>
                    {intro ? <p className="ad-detail-intro" title={intro}>{intro}</p> : null}
                  </div>
                  {facts.length ? (
                    <dl className="ad-detail-rows">
                      {facts.map((row) => (
                        <div key={row.label} title={row.title}>
                          <dt>{row.label}</dt>
                          <dd>{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {canEdit ? <ClassificationEditor ad={ad} onSaved={onClassified} open={editing} /> : null}
                </section>

                {!editing && (allowSimilar || allowGenerate) ? (
                  <div className="ad-detail-note">
                    <p className="typography-label-md text-ws-static-strong">What Remix does</p>
                    <p className="typography-body-sm text-ws-static-base">
                      {`We keep this ad's structure${kind ? ` (${kind})` : ""}${hook ? ` and its ${hook} hook` : ""}, then write and design it for your brand. You see it before anything goes out.`}
                    </p>
                  </div>
                ) : null}
              </div>

              {/* No line above the buttons (Robin, 26 Dec 2026). As large as the setup's buttons, 40 px (Robin, 28 Dec 2026). */}
              <div className="detail-foot ad-detail-foot">
                {allowSimilar || allowGenerate ? (
                  <Button
                    type="button"
                    data-create-similar
                    size="sm"
                    preset="filled"
                    variant="primary"
                    className="flex-1"
                    onClick={() => {
                      onClose();
                      remix(ad);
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
                    size="sm"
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
                  size="sm"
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
                    size="sm"
                    preset="ghost"
                    variant="danger"
                    onClick={() => onRemove(ad)}
                  />
                ) : null}
              </div>
            </aside>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

/** What an ad is called where its picture is not shown. */
function cardTitle(ad: Ad): string {
  return ad.hook?.trim() || ad.company;
}

function commonest(values: (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best: string | null = null;
  for (const [value, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = value;
  return best;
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
