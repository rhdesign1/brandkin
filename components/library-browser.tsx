"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark01Icon, RepeatIcon } from "@hugeicons/core-free-icons";
import { Button, IconButton } from "@wideset/react";
import { EmptyState } from "@/components/empty-state";
import { hi } from "@/components/hugeicon";
import { BookmarkSolid, solidIcon } from "@/components/side-icons";
import { useColumns } from "@/components/use-columns";
import { VirtualColumn } from "@/components/virtual-column";
import { AdModal, mediaSrc } from "@/components/ad-modal";
import { useCatalog } from "@/components/library-catalog";
import { useFilterSelection } from "@/components/library-query";
import { brandName, sameBrand } from "@/lib/brands";
import { BrandMark } from "@/components/brand-mark";
import { Creative } from "@/components/creative";
import { GeneratedCard } from "@/components/generated-card";
import { GhostCard } from "@/components/ghost-card";
import { startAdDrag } from "@/lib/ad-drag";
import { remix } from "@/lib/ask/runs";
import { openAsk } from "@/lib/ask/store";
import { clearCanvas, setEditing, useCanvasSlots, type CanvasSlot } from "@/lib/generate/canvas-store";
import { appendAds, cardHeadline, creativeRatio } from "@/lib/feed";
import { readShortlist, toggleShortlist, useShortlisted } from "@/lib/shortlist";
import { emptyAd } from "@/lib/validate";
import { href, serialize } from "@/lib/filters";
import type { Ad, Filters, LibraryAd } from "@/lib/types";
import { onOpenAd } from "@/lib/open-ad";

const NO_SLOTS: CanvasSlot[] = [];

const GHOST_RATIOS = [1, 4 / 5, 1.91];
const SaveIcon = hi(Bookmark01Icon);

/** The ad open in the detail, kept outside the grid so a remount (catalog arriving) does not close it. */
let lastOpen: { ad: Ad; pushed: boolean } | null = null;
function carriedOpen(): Ad | null {
  if (typeof window === "undefined" || !lastOpen) return null;
  return new URLSearchParams(window.location.search).get("ad") === lastOpen.ad.id ? lastOpen.ad : null;
}
const SavedIcon = solidIcon(BookmarkSolid);
const RemixIcon = hi(RepeatIcon);

function preloadMedia(ad: Ad) {
  if (!ad.storageKey) return;
  const image = new Image();
  image.src = mediaSrc(ad);
}

const AdCard = memo(function AdCard({
  ad,
  hrefTo,
  serveMedia,
  ratio,
  allowSimilar = true,
  allowGenerate = false,
  priority = false,
  onOpen,
  onRatio,
}: {
  ad: LibraryAd;
  hrefTo: string;
  serveMedia: boolean;
  ratio: number;
  onOpen: (ad: LibraryAd) => void;
  onRatio: (id: string, ratio: number) => void;
  allowSimilar?: boolean;
  allowGenerate?: boolean;
  priority?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  const saved = useShortlisted(ad.id);
  const report = useCallback((width: number, height: number) => {
    if (!width || !height) return;
    const next = width / height;
    if (Math.abs(next - ratio) / ratio < 0.01) return;
    const top = box.current?.getBoundingClientRect().top ?? 0;
    if (top < window.innerHeight) return;
    onRatio(ad.id, next);
  }, [ad.id, onRatio, ratio]);
  const frame = (
    <Link
      href={hrefTo}
      scroll={false}
      data-card
      aria-label={`${ad.company}, ${cardHeadline(ad.hook, ad.format)}`}
      draggable={allowSimilar || allowGenerate}
      onDragStart={(event) => {
        if (allowSimilar || allowGenerate) startAdDrag(event, ad);
      }}
      onPointerEnter={() => preloadMedia(ad)}
      onPointerDown={() => preloadMedia(ad)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
        const coarse = window.matchMedia("(hover: none)").matches;
        if (coarse && !revealed) {
          event.preventDefault();
          setRevealed(true);
          return;
        }
        event.preventDefault();
        onOpen(ad);
      }}
      className="group absolute inset-0 block overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Creative ad={ad} serveMedia={serveMedia} fit="cover" lazy={!priority} priority={priority} onIntrinsic={ad.width && ad.height ? undefined : report} />
      {allowSimilar || allowGenerate ? (
        <Button
          type="button"
          data-remix
          size="sm"
          preset="filled"
          variant="primary"
          className="absolute top-ws-5 right-ws-5 z-10 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-has-focus-visible:opacity-100 data-[revealed=true]:opacity-100"
          data-revealed={revealed}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            remix(ad);
          }}
        >
          <Button.Icon icon={RemixIcon} />
          Remix
        </Button>
      ) : null}
      <div
        data-revealed={revealed}
        className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-1 items-center gap-ws-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-ws-6 pt-ws-14 opacity-0 transition duration-150 motion-reduce:transition-none group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 group-has-focus-visible:translate-y-0 group-has-focus-visible:opacity-100 data-[revealed=true]:translate-y-0 data-[revealed=true]:opacity-100"
      >
        <BrandMark company={ad.company} />
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">{ad.company}</p>
      </div>
      <IconButton
        icon={saved ? SavedIcon : SaveIcon}
        aria-label={saved ? "Saved" : "Save"}
        aria-pressed={saved}
        title={saved ? "Saved" : "Save"}
        size="sm"
        preset="border"
        variant="secondary"
        // A click leaves the focus on the button, so only a focus from the keyboard keeps it in view once the mouse is gone.
        className="absolute right-ws-5 bottom-ws-5 z-10 rounded-ws-control-full opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-has-focus-visible:opacity-100 data-[revealed=true]:opacity-100"
        data-revealed={revealed}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          toggleShortlist(ad.id);
        }}
      />
    </Link>
  );
  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: ratio }}>
      {frame}
    </div>
  );
});

export function LibraryBrowser({
  filters,
  initialAds,
  total,
  serveMedia,
  focus,
  allowSimilar = true,
  canRemove = false,
  allowGenerate = false,
  onReset,
  path = "/",
  onlySaved = false,
  onlyGenerated = false,
}: {
  filters: Filters;
  initialAds: LibraryAd[];
  total: number;
  serveMedia: boolean;
  focus: Ad | null;
  allowSimilar?: boolean;
  canRemove?: boolean;
  allowGenerate?: boolean;
  onReset?: () => void;
  path?: string;
  onlySaved?: boolean;
  onlyGenerated?: boolean;
}) {
  const [grid, columns] = useColumns();
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const assign = useRef<{ count: number; map: Map<string, number> }>({ count: 0, map: new Map() });
  const onRatio = useCallback((id: string, ratio: number) => {
    setRatios((current) => current[id] === ratio ? current : { ...current, [id]: ratio });
  }, []);
  const ratioOf = useCallback((ad: LibraryAd) => ratios[ad.id] ?? creativeRatio(ad), [ratios]);
  const [ads, setAds] = useState(initialAds);
  const [dropped, setDropped] = useState<string[]>([]);
  // Generated ads live on Home and in the Generated view, never in the Library grid.
  const canvasSlots = useCanvasSlots();
  const slots = onlyGenerated ? canvasSlots : NO_SLOTS;
  const visibleAds = useMemo(() => {
    if (!onlySaved || dropped.length === 0) return ads;
    const gone = new Set(dropped);
    return ads.filter((ad) => !gone.has(ad.id));
  }, [ads, dropped, onlySaved]);
  const shown = useMemo(() => {
    const lead = slots.map((slot) => {
      const ad = emptyAd(slot.id);
      if (slot.variant) {
        ad.company = slot.variant.headline.slice(0, 48);
        ad.hook = slot.variant.headline;
        ad.introText = slot.variant.body;
        ad.cta = slot.variant.cta;
        ad.width = slot.variant.format.width;
        ad.height = slot.variant.format.height;
        ad.platform = slot.variant.format.platform;
        ad.archetypeNo = slot.variant.archetypeNo;
      } else {
        ad.company = "Generating";
        ad.hook = "Generating";
        ad.width = slot.width || 1080;
        ad.height = slot.height || 1350;
      }
      return ad;
    });
    if (onlyGenerated) return lead;
    return onlySaved ? visibleAds : [...lead, ...visibleAds];
  }, [onlyGenerated, onlySaved, slots, visibleAds]);
  // The grid remounts when the full catalog arrives; keep an ad opened just before that open.
  const [opened, setOpened] = useState<Ad | null>(() => focus && filters.ad === focus.id ? focus : carriedOpen());
  const [loading, setLoading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ removalId: string; previous: LibraryAd[]; count: number } | null>(null);
  const adsRef = useRef(initialAds);
  const pageRef = useRef(1);
  const loadingRef = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const pushed = useRef(Boolean(lastOpen && lastOpen.pushed && carriedOpen()));
  useEffect(() => {
    lastOpen = opened ? { ad: opened, pushed: pushed.current } : null;
  }, [opened]);
  useEffect(() => {
    if (!onlySaved) return;
    const sync = () => {
      const saved = readShortlist();
      setDropped(adsRef.current.filter((ad) => !saved.has(ad.id)).map((ad) => ad.id));
    };
    window.addEventListener("brandkin-shortlist", sync);
    return () => window.removeEventListener("brandkin-shortlist", sync);
  }, [onlySaved]);
  const brief = filters.brief;
  const narrowed = Boolean(filters.q || filters.industry.length || filters.archetype.length || filters.hook.length || filters.format.length || filters.platform.length || filters.untagged || filters.similar);
  const done = ads.length >= total;

  const dropRemoved = useCallback((ids: string[]) => {
    const gone = new Set(ids);
    const next = adsRef.current.filter((item) => !gone.has(item.id));
    adsRef.current = next;
    setAds(next);
    setOpened((current) => {
      if (current && gone.has(current.id)) {
        window.history.replaceState(null, "", href(filters, { ad: null, page: 1 }, path));
        return null;
      }
      return current;
    });
  }, [filters, path]);

  const removeAds = useCallback(async (targets: { id: string }[]) => {
    if (!targets.length || removing) return;
    setRemoving(true);
    setRemoveError(null);
    const previous = adsRef.current;
    try {
      const response = await fetch("/api/library/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: targets.map((item) => item.id) }),
      });
      const payload = (await response.json().catch(() => ({}))) as { removalId?: string; error?: string };
      if (!response.ok || !payload.removalId) throw new Error(payload.error || "Could not remove the ads.");
      dropRemoved(targets.map((item) => item.id));
      setUndo({ removalId: payload.removalId, previous, count: targets.length });
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Could not remove the ads.");
    } finally {
      setRemoving(false);
    }
  }, [dropRemoved, removing]);

  const undoLast = useCallback(async () => {
    if (!undo) return;
    const last = undo;
    setUndo(null);
    setRemoveError(null);
    try {
      const response = await fetch("/api/library/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ undo: last.removalId }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Could not undo.");
      adsRef.current = last.previous;
      setAds(last.previous);
    } catch (error) {
      setUndo(last);
      setRemoveError(error instanceof Error ? error.message : "Could not undo.");
    }
  }, [undo]);

  const openNow = useCallback((ad: Ad) => {
    performance.mark("modal-click");
    setOpened(ad);
    const url = href(filters, { ad: ad.id, page: 1 }, path);
    if (pushed.current) window.history.replaceState({ brandkinAd: ad.id }, "", url);
    else {
      window.history.pushState({ brandkinAd: ad.id }, "", url);
      pushed.current = true;
    }
  }, [filters, path]);

  // A link from Ask Adkin: an ad on this page opens in place, any other arrives as a new `focus`.
  useEffect(() => onOpenAd((id) => {
    const ad = adsRef.current.find((item) => item.id === id) ?? (focus?.id === id ? focus : null);
    if (ad) openNow(ad);
    return Boolean(ad);
  }), [focus, openNow]);
  useEffect(() => {
    if (focus && new URLSearchParams(window.location.search).get("ad") === focus.id) setOpened(focus);
  }, [focus]);

  const closeNow = useCallback(() => {
    setOpened(null);
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", href(filters, { ad: null, page: 1 }, path));
  }, [filters, path]);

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

  const upcoming = useRef<{ page: number; promise: Promise<LibraryAd[] | null> } | null>(null);
  const requestPage = useCallback((page: number) => {
    const params = new URLSearchParams(serialize({ ...filters, ad: null, page }));
    params.set("counts", "0");
    return fetch(`/api/library?${params.toString()}`).then(async (response) => {
      if (!response.ok) return null;
      const payload = (await response.json()) as { ads?: LibraryAd[] };
      return payload.ads ?? [];
    }).catch(() => null);
  }, [filters]);

  const loadMore = useCallback(async () => {
    if (brief || loadingRef.current || adsRef.current.length >= total) return;
    loadingRef.current = true;
    setLoading(true);
    const nextPage = pageRef.current + 1;
    const ready = upcoming.current?.page === nextPage ? upcoming.current.promise : requestPage(nextPage);
    upcoming.current = null;
    try {
      const incoming = await ready;
      if (!incoming) return;
      const merged = appendAds(adsRef.current, incoming);
      adsRef.current = merged;
      pageRef.current = nextPage;
      setAds(merged);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [brief, requestPage, total]);

  useEffect(() => {
    if (brief || adsRef.current.length >= total) return;
    const page = pageRef.current + 1;
    if (upcoming.current?.page === page) return;
    upcoming.current = { page, promise: requestPage(page) };
  }, [ads.length, brief, requestPage, total]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || brief || done) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "1200px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [brief, done, loadMore, ads.length]);

  const packed = useMemo(() => {
    if (slots.length) {
      const heights = Array.from({ length: columns }, () => 0);
      const next: LibraryAd[][] = Array.from({ length: columns }, () => []);
      for (const ad of shown) {
        let column = 0;
        for (let index = 1; index < columns; index += 1) if (heights[index] < heights[column]) column = index;
        next[column].push(ad);
        heights[column] += 1 / ratioOf(ad);
      }
      return next;
    }
    const state = assign.current;
    if (state.count !== columns) {
      state.count = columns;
      state.map = new Map();
    }
    const heights = Array.from({ length: columns }, () => 0);
    const pending: LibraryAd[] = [];
    for (const ad of shown) {
      const column = state.map.get(ad.id);
      if (column != null && column < columns) heights[column] += 1 / ratioOf(ad);
      else pending.push(ad);
    }
    for (const ad of pending) {
      let column = 0;
      for (let index = 1; index < columns; index += 1) if (heights[index] < heights[column]) column = index;
      state.map.set(ad.id, column);
      heights[column] += 1 / ratioOf(ad);
    }
    const next: LibraryAd[][] = Array.from({ length: columns }, () => []);
    for (const ad of shown) next[state.map.get(ad.id) ?? 0].push(ad);
    return next;
  }, [shown, columns, ratioOf]);

  const openAd = opened;
  // The open ad's brand: its other ads stand under it, and previous and next move through them. They come from the whole
  // library where the browser holds it; where it pages through the server instead, the brand's ads are asked for.
  const catalog = useCatalog();
  const openBrand = opened ? brandName(opened.company) : "";
  const [fetched, setFetched] = useState<{ brand: string; ads: Ad[] } | null>(null);
  useEffect(() => {
    if (!openBrand || catalog) return;
    let cancel = false;
    const params = new URLSearchParams({ company: openBrand, counts: "0" });
    fetch(`/api/library?${params.toString()}`)
      .then(async (response) => (response.ok ? ((await response.json()) as { ads?: Ad[] }).ads ?? [] : []))
      .then((found) => { if (!cancel) setFetched({ brand: openBrand, ads: found }); })
      .catch(() => {});
    return () => { cancel = true; };
  }, [openBrand, catalog]);
  const siblings = useMemo(() => {
    if (!opened) return [];
    const pool = catalog ?? [...(fetched?.brand === openBrand ? fetched.ads : []), ...ads];
    const seen = new Set<string>();
    return pool.filter((ad) => {
      if (seen.has(ad.id) || !sameBrand(ad.company, opened.company) || ad.reviewStatus === "rejected") return false;
      seen.add(ad.id);
      return true;
    });
  }, [opened, catalog, fetched, openBrand, ads]);
  const selection = useFilterSelection();
  const explore = useCallback((brand: string) => {
    setOpened(null);
    pushed.current = false;
    // The address drops the open ad first: the filters keep whatever ad the address still names.
    window.history.replaceState(null, "", href(filters, { ad: null, page: 1 }, path));
    if (selection) selection.patch({ company: brand, ad: null });
    else window.location.assign(href(filters, { company: brand, ad: null, page: 1 }, path));
  }, [selection, filters, path]);

  return (
    <>
      {shown.length === 0 ? (
        onlyGenerated ? (
          <EmptyState
            title="No generated ads yet"
            art="generated"
            description="Ask Adkin to make some, or press Remix on an ad in the library. New ads land here."
            action={<Button type="button" size="sm" preset="border" variant="secondary" onClick={openAsk}>Ask Adkin</Button>}
          />
        ) : onlySaved && !narrowed ? (
          <EmptyState
            title="No saved ads yet"
            art="saved"
            description="Bookmark ads in the library to keep them here."
            action={<Button asChild size="sm"><Link href="/">Browse the library</Link></Button>}
          />
        ) : onlySaved ? (
          <EmptyState
            title="Nothing saved matches"
            art="filtered"
            description="Try a different filter, or clear them to see everything you saved."
            action={onReset ? <Button type="button" size="sm" preset="border" variant="secondary" onClick={onReset}>Clear filters</Button> : undefined}
          />
        ) : (
          <EmptyState
            title="Nothing matches"
            art="search"
            description="Try a different filter, or go back to the full library."
            action={onReset
              ? <Button type="button" size="sm" preset="border" variant="secondary" onClick={onReset}>Back to the full library</Button>
              : <Button asChild size="sm" preset="border" variant="secondary"><Link href="/">Back to the full library</Link></Button>}
          />
        )
      ) : (
        <div ref={grid}>
          {slots.length ? (
            <div className="mb-3 flex items-center justify-between text-sm">
              <p>{slots.some((slot) => slot.state !== "ready") ? `Building ${slots.filter((slot) => slot.state === "ready").length} of ${slots.length}` : `${slots.length} generated in the grid`}</p>
              <button type="button" className="underline" onClick={() => clearCanvas()}>Clear generated</button>
            </div>
          ) : null}
        <div className="flex items-start gap-3">
          {packed.map((column, index) => (
            <VirtualColumn key={index} items={column} ratioOf={ratioOf} render={(ad, cardIndex) => {
              const slot = slots.find((item) => item.id === ad.id);
              if (slot) return <GeneratedCard key={ad.id} slot={slot} onOpen={() => setEditing(ad.id)} />;
              return (
                <AdCard
                  key={ad.id}
                  ad={ad}
                  hrefTo={href(filters, { ad: ad.id, page: 1 }, path)}
                  serveMedia={serveMedia}
                  priority={cardIndex === 0}
                  ratio={ratioOf(ad)}
                  onOpen={openNow}
                  onRatio={onRatio}
                  allowSimilar={allowSimilar}
                  allowGenerate={allowGenerate}
                />
              );
            }} />
          ))}
        </div>
        {loading ? (
          <div className="mt-3 flex items-start gap-3" aria-hidden>
            {packed.map((_, index) => (
              <div key={index} className="flex min-w-0 flex-1 flex-col gap-3">
                {[0, 1].map((ghost) => (
                  <GhostCard key={ghost} ratio={GHOST_RATIOS[(index + ghost) % GHOST_RATIOS.length]} />
                ))}
              </div>
            ))}
          </div>
        ) : null}
        </div>
      )}
      <div ref={sentinel} className="h-px" />
      {!brief && done && total > 0 ? (
        <p className="py-8 text-center text-xs text-muted-foreground">{onlySaved ? "End of saved ads" : "End of the library"}</p>
      ) : null}
      {brief && done && total > 0 ? (
        <p className="py-8 text-center text-xs text-muted-foreground">End of this brief</p>
      ) : null}
      <AdModal
        ad={openAd}
        siblings={siblings}
        onOpen={openNow}
        onExplore={onlySaved || onlyGenerated ? undefined : explore}
        serveMedia={serveMedia}
        allowSimilar={allowSimilar}
        allowGenerate={allowGenerate}
        removing={removing}
        onRemove={canRemove ? (ad) => void removeAds([ad]) : undefined}
        canEdit={canRemove}
        onClassified={(next) => {
          setAds((current) => current.map((item) => item.id === next.id ? { ...item, ...next } : item));
          adsRef.current = adsRef.current.map((item) => item.id === next.id ? { ...item, ...next } : item);
          setOpened((current) => current && current.id === next.id ? { ...current, ...next } : current);
        }}
        onClose={closeNow}
      />
      {removeError ? <p className="pb-2 text-sm text-destructive">{removeError}</p> : null}
      {undo ? (
        <div
          role="status"
          data-undo-toast
          className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-card px-4 py-2 text-sm shadow-lg ring-1 ring-foreground/15"
        >
          <span>{undo.count === 1 ? "Removed from the library" : `Removed ${undo.count} from the library`}</span>
          <button type="button" className="font-medium underline" onClick={() => void undoLast()}>Undo</button>
        </div>
      ) : null}
    </>
  );
}
