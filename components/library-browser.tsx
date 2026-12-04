"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { AdModal, mediaSrc } from "@/components/ad-modal";
import { Creative } from "@/components/creative";
import { Skeleton } from "@/components/skeleton";
import { appendAds, cardHeadline, cardRatio } from "@/lib/feed";
import { href, serialize } from "@/lib/filters";
import { archetypeLabel } from "@/lib/taxonomy";
import type { Ad, Filters, LibraryAd } from "@/lib/types";

const layoutSpring = { type: "spring" as const, visualDuration: 0.28, bounce: 0.1 };

function preloadMedia(ad: Ad) {
  if (!ad.storageKey) return;
  const image = new Image();
  image.src = mediaSrc(ad);
}

const AdCard = memo(function AdCard({
  ad,
  hrefTo,
  serveMedia,
  held,
  shareMotion,
  onOpen,
}: {
  ad: LibraryAd;
  hrefTo: string;
  serveMedia: boolean;
  held: boolean;
  shareMotion: boolean;
  onOpen: (ad: LibraryAd) => void;
}) {
  const ratio = cardRatio(ad.id);
  const frame = (
    <Link
      href={hrefTo}
      scroll={false}
      data-card
      data-open={held}
      aria-label={`${ad.company}, ${cardHeadline(ad.hook, ad.format)}`}
      onPointerEnter={() => preloadMedia(ad)}
      onPointerDown={() => preloadMedia(ad)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        onOpen(ad);
      }}
      className="group relative block h-full w-full overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Creative ad={ad} serveMedia={serveMedia} fit="contain" frameClass="h-full w-full" />
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-foreground/50 p-3 opacity-0 transition-opacity duration-150 motion-reduce:transition-none group-hover:opacity-100 group-focus-visible:opacity-100">
        <p className="truncate text-sm font-medium text-background">{ad.company}</p>
        <p className="truncate text-xs text-background/80">
          {cardHeadline(ad.hook, ad.format)}
          {ad.hook?.trim() ? ` · ${archetypeLabel(ad.archetypeNo)}` : ""}
        </p>
      </div>
    </Link>
  );
  if (!shareMotion || held) {
    return (
      <div className={`mb-3 w-full break-inside-avoid ${held ? "invisible" : ""}`} style={{ aspectRatio: ratio }} aria-hidden={held}>
        {frame}
      </div>
    );
  }
  return (
    <motion.div
      layoutId={`ad-thumb-${ad.id}`}
      className="mb-3 w-full break-inside-avoid overflow-hidden rounded-xl"
      style={{ aspectRatio: ratio }}
      transition={{ layout: layoutSpring }}
    >
      {frame}
    </motion.div>
  );
});

export function LibraryBrowser({
  filters,
  initialAds,
  total,
  serveMedia,
  focus,
}: {
  filters: Filters;
  initialAds: LibraryAd[];
  total: number;
  serveMedia: boolean;
  focus: Ad | null;
}) {
  const reduce = useReducedMotion();
  const shareMotion = !reduce;
  const [ads, setAds] = useState(initialAds);
  const [opened, setOpened] = useState<Ad | null>(focus && filters.ad === focus.id ? focus : null);
  const [loading, setLoading] = useState(false);
  const adsRef = useRef(initialAds);
  const pageRef = useRef(1);
  const loadingRef = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const brief = filters.brief;
  const done = ads.length >= total;

  const openNow = useCallback((ad: Ad) => {
    performance.mark("modal-click");
    setOpened(ad);
    const url = href(filters, { ad: ad.id, page: 1 });
    if (pushed.current) window.history.replaceState({ brandkinAd: ad.id }, "", url);
    else {
      window.history.pushState({ brandkinAd: ad.id }, "", url);
      pushed.current = true;
    }
  }, [filters]);

  const closeNow = useCallback(() => {
    setOpened(null);
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", href(filters, { ad: null, page: 1 }));
  }, [filters]);

  useEffect(() => {
    function onPop() {
      pushed.current = false;
      const id = new URLSearchParams(window.location.search).get("ad");
      if (!id) {
        setOpened(null);
        return;
      }
      setOpened(adsRef.current.find((item) => item.id === id) ?? (focus?.id === id ? focus : null));
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [focus]);

  useLayoutEffect(() => {
    if (!opened || !performance.getEntriesByName("modal-click").length) return;
    performance.mark("modal-commit");
    const commit = performance.measure("modal-commit", "modal-click", "modal-commit");
    (window as unknown as { __modalCommitMs?: number }).__modalCommitMs = commit.duration;
    const frame = requestAnimationFrame(() => {
      performance.mark("modal-frame");
      const measured = performance.measure("modal-open", "modal-click", "modal-frame");
      (window as unknown as { __modalOpenMs?: number }).__modalOpenMs = measured.duration;
      performance.clearMarks("modal-click");
      performance.clearMarks("modal-commit");
      performance.clearMarks("modal-frame");
      performance.clearMeasures("modal-open");
      performance.clearMeasures("modal-commit");
    });
    return () => cancelAnimationFrame(frame);
  }, [opened]);

  const loadMore = useCallback(async () => {
    if (brief || loadingRef.current || adsRef.current.length >= total) return;
    loadingRef.current = true;
    setLoading(true);
    const nextPage = pageRef.current + 1;
    const params = new URLSearchParams(serialize({ ...filters, ad: null, page: nextPage }));
    params.set("counts", "0");
    try {
      const response = await fetch(`/api/library?${params.toString()}`);
      if (!response.ok) return;
      const payload = (await response.json()) as { ads?: LibraryAd[] };
      const merged = appendAds(adsRef.current, payload.ads ?? []);
      adsRef.current = merged;
      pageRef.current = nextPage;
      setAds(merged);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [brief, filters, total]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || brief || done) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "720px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [brief, done, loadMore, ads.length]);

  const openAd = opened;
  const index = openAd ? ads.findIndex((ad) => ad.id === openAd.id) : -1;

  const step = useCallback(async (delta: number) => {
    if (!opened) return;
    const current = adsRef.current.findIndex((ad) => ad.id === opened.id);
    if (current < 0) return;
    const target = current + delta;
    if (target >= adsRef.current.length && delta > 0 && adsRef.current.length < total) {
      await loadMore();
    }
    const next = adsRef.current[target];
    if (next) openNow(next);
  }, [opened, loadMore, openNow, total]);

  return (
    <LayoutGroup>
      {ads.length === 0 ? (
        <div className="py-16 text-sm text-muted-foreground">
          <p>Nothing in the library matches.</p>
          <Link href="/" className="mt-2 inline-block underline">Back to the full library</Link>
        </div>
      ) : (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5 2xl:columns-6">
          {ads.map((ad) => (
            <AdCard
              key={ad.id}
              ad={ad}
              hrefTo={href(filters, { ad: ad.id, page: 1 })}
              serveMedia={serveMedia}
              held={shareMotion && opened?.id === ad.id}
              shareMotion={shareMotion}
              onOpen={openNow}
            />
          ))}
          {loading
            ? Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={`skeleton-${index}`} className="mb-3 aspect-[4/5] break-inside-avoid rounded-xl" />
            ))
            : null}
        </div>
      )}
      <div ref={sentinel} className="h-px" />
      {!brief && done && total > 0 ? (
        <p className="py-8 text-center text-xs text-muted-foreground">End of the library</p>
      ) : null}
      {brief && done && total > 0 ? (
        <p className="py-8 text-center text-xs text-muted-foreground">End of this brief</p>
      ) : null}
      <AdModal
        ad={openAd}
        index={index}
        total={ads.length}
        canNext={index >= 0 && (index < ads.length - 1 || ads.length < total)}
        serveMedia={serveMedia}
        onClose={closeNow}
        onStep={(delta) => void step(delta)}
      />
    </LayoutGroup>
  );
}
