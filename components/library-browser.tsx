"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { AdModal } from "@/components/ad-modal";
import { Creative } from "@/components/creative";
import { Skeleton } from "@/components/skeleton";
import { appendAds, cardHeadline } from "@/lib/feed";
import { href, serialize } from "@/lib/filters";
import { archetypeLabel } from "@/lib/taxonomy";
import type { Ad, Filters, LibraryAd } from "@/lib/types";

const numberFormat = new Intl.NumberFormat("en");

function aspectFor(id: string): string {
  const aspects = ["aspect-[4/5]", "aspect-square", "aspect-[3/4]", "aspect-[5/4]"];
  let hash = 0;
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return aspects[hash % aspects.length];
}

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
  const router = useRouter();
  const reduce = useReducedMotion();
  const mobile = useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(max-width: 767px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false,
  );
  const shareMotion = !reduce && !mobile;
  const [ads, setAds] = useState(initialAds);
  const [loading, setLoading] = useState(false);
  const adsRef = useRef(initialAds);
  const pageRef = useRef(1);
  const loadingRef = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const brief = filters.brief;
  const done = ads.length >= total;

  const open = useCallback((id: string | null) => {
    router.replace(href(filters, { ad: id, page: 1 }), { scroll: false });
  }, [filters, router]);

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

  const openAd = (focus && focus.id === filters.ad ? focus : null) ?? ads.find((ad) => ad.id === filters.ad) ?? null;
  const index = openAd ? ads.findIndex((ad) => ad.id === openAd.id) : -1;

  const step = useCallback(async (delta: number) => {
    const current = adsRef.current.findIndex((ad) => ad.id === filters.ad);
    if (current < 0) return;
    const target = current + delta;
    if (target >= adsRef.current.length && delta > 0 && adsRef.current.length < total) {
      await loadMore();
    }
    const next = adsRef.current[target];
    if (next) open(next.id);
  }, [filters.ad, loadMore, open, total]);

  return (
    <LayoutGroup>
      <p className="mb-3 text-xs text-muted-foreground">
        {total
          ? `${numberFormat.format(ads.length)} of ${numberFormat.format(total)}`
          : "No matches"}
        {filters.maxPerCompany ? " · max 2 per brand" : ""}
      </p>
      {ads.length === 0 ? (
        <div className="py-16 text-sm text-muted-foreground">
          <p>Nothing in the library matches.</p>
          <Link href="/" className="mt-2 inline-block underline">Back to the full library</Link>
        </div>
      ) : (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5 2xl:columns-6">
          {ads.map((ad) => {
            const held = shareMotion && filters.ad === ad.id;
            const aspect = aspectFor(ad.id);
            return (
              <Link
                key={ad.id}
                href={href(filters, { ad: ad.id, page: 1 })}
                scroll={false}
                data-card
                data-open={filters.ad === ad.id}
                aria-label={`${ad.company}, ${cardHeadline(ad.hook, ad.format)}`}
                className="group relative mb-3 block break-inside-avoid overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="relative">
                  {held ? (
                    <div className="invisible" aria-hidden>
                      <Creative ad={ad} serveMedia={serveMedia} frameClass={aspect} />
                    </div>
                  ) : (
                    <motion.div layoutId={shareMotion ? `ad-thumb-${ad.id}` : undefined} className="overflow-hidden rounded-xl" transition={{ layout: { type: "spring", bounce: 0.16, duration: 0.5 } }}>
                      <Creative ad={ad} serveMedia={serveMedia} frameClass={aspect} />
                    </motion.div>
                  )}
                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-foreground/0 p-3 opacity-0 transition-opacity duration-200 group-hover:bg-foreground/50 group-hover:opacity-100 group-focus-visible:bg-foreground/50 group-focus-visible:opacity-100">
                    <p className="truncate text-sm font-medium text-background">{ad.company}</p>
                    <p className="truncate text-xs text-background/80">
                      {cardHeadline(ad.hook, ad.format)}
                      {ad.hook?.trim() ? ` · ${archetypeLabel(ad.archetypeNo)}` : ""}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
          {loading
            ? Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={`skeleton-${index}`} className={`mb-3 break-inside-avoid rounded-xl ${aspectFor(`skeleton-${index}`)}`} />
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
        onClose={() => open(null)}
        onStep={(delta) => void step(delta)}
      />
    </LayoutGroup>
  );
}
