"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bookmark, Sparkles } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { AdModal, mediaSrc } from "@/components/ad-modal";
import { BrandMark } from "@/components/brand-mark";
import { Creative } from "@/components/creative";
import { GeneratedCard } from "@/components/generated-card";
import { GhostCard } from "@/components/ghost-card";
import { openGenerateSimilar, openSimilarPrompt } from "@/components/generate-prompt";
import { clearCanvas, setEditing, useCanvasSlots } from "@/lib/generate/canvas-store";
import { appendAds, cardHeadline, creativeRatio } from "@/lib/feed";
import { idsBetween, toggleId } from "@/lib/inbox-select";
import { toggleShortlist, useShortlisted } from "@/lib/shortlist";
import { emptyAd } from "@/lib/validate";
import { href, serialize } from "@/lib/filters";
import type { Ad, Filters, LibraryAd } from "@/lib/types";

const layoutSpring = { type: "spring" as const, visualDuration: 0.28, bounce: 0.1 };
const GHOST_RATIOS = [1, 4 / 5, 1.91];

function preloadMedia(ad: Ad) {
  if (!ad.storageKey) return;
  const image = new Image();
  image.src = mediaSrc(ad);
}

function columnCount(width: number): number {
  if (width >= 1536) return 6;
  if (width >= 1280) return 5;
  if (width >= 1024) return 4;
  if (width >= 640) return 3;
  return 2;
}

function useColumnCount(): number {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("resize", onChange);
      return () => window.removeEventListener("resize", onChange);
    },
    () => columnCount(window.innerWidth),
    () => 5,
  );
}

const AdCard = memo(function AdCard({
  ad,
  hrefTo,
  serveMedia,
  held,
  shareMotion,
  ratio,
  reserved,
  allowSimilar = true,
  allowGenerate = false,
  selecting = false,
  selected = false,
  onOpen,
  onSelect,
  onRatio,
}: {
  ad: LibraryAd;
  hrefTo: string;
  serveMedia: boolean;
  held: boolean;
  shareMotion: boolean;
  ratio: number;
  reserved: boolean;
  onOpen: (ad: LibraryAd) => void;
  onSelect: (ad: LibraryAd, shift: boolean) => void;
  onRatio: (id: string, ratio: number) => void;
  allowSimilar?: boolean;
  allowGenerate?: boolean;
  selecting?: boolean;
  selected?: boolean;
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
      data-open={held}
      aria-label={`${ad.company}, ${cardHeadline(ad.hook, ad.format)}`}
      onPointerEnter={() => preloadMedia(ad)}
      onPointerDown={() => preloadMedia(ad)}
      onClick={(event) => {
        if (selecting) {
          event.preventDefault();
          onSelect(ad, event.shiftKey);
          return;
        }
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
      data-selected={selected}
      className={`${reserved
        ? "group absolute inset-0 block overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
        : "group relative block overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"} ${selected ? "ring-2 ring-foreground" : ""}`}
    >
      <Creative ad={ad} serveMedia={serveMedia} fit={reserved ? "cover" : "natural"} onIntrinsic={report} />
      {selecting ? (
        <span
          aria-hidden
          className={`absolute top-2 left-2 z-10 grid size-6 place-items-center rounded-full text-xs ring-1 ring-white/80 ${selected ? "bg-foreground text-background" : "bg-black/45 text-transparent"}`}
        >
          ✓
        </span>
      ) : null}
      <div
        data-revealed={revealed}
        className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-1 items-center gap-2 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2.5 pt-8 opacity-0 transition duration-150 motion-reduce:transition-none group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 data-[revealed=true]:translate-y-0 data-[revealed=true]:opacity-100"
      >
        <BrandMark company={ad.company} />
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">{ad.company}</p>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "Saved to shortlist" : "Save to shortlist"}
          title={saved ? "Saved to shortlist" : "Save to shortlist"}
          className="pointer-events-auto grid size-7 place-items-center rounded-full bg-white/15 text-white"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            toggleShortlist(ad.id);
          }}
        >
          <Bookmark className="size-3.5" fill={saved ? "currentColor" : "none"} />
        </button>
        {allowSimilar ? (
        <button
          type="button"
          aria-label="Create similar"
          title="Create similar"
          className="pointer-events-auto grid size-7 place-items-center rounded-full bg-white/15 text-white"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            openSimilarPrompt(ad);
          }}
        >
          <Sparkles className="size-3.5" />
        </button>
        ) : null}
        {allowGenerate ? (
          <button
            type="button"
            aria-label="Generate similar"
            title="Generate similar"
            className="pointer-events-auto h-7 rounded-full bg-white/15 px-2 text-[11px] font-medium text-white"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              openGenerateSimilar(ad);
            }}
          >
            Similar
          </button>
        ) : null}
      </div>
    </Link>
  );
  const boxClass = `relative w-full overflow-hidden rounded-xl ${held ? "invisible" : ""}`;
  if (!shareMotion || held) {
    return (
      <div ref={box} className={boxClass} style={reserved ? { aspectRatio: ratio } : undefined} aria-hidden={held}>
        {held ? null : frame}
      </div>
    );
  }
  return (
    <motion.div
      ref={box}
      layoutId={`ad-thumb-${ad.id}`}
      className={boxClass}
      style={reserved ? { aspectRatio: ratio } : undefined}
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
  allowSimilar = true,
  canRemove = false,
  allowGenerate = false,
}: {
  filters: Filters;
  initialAds: LibraryAd[];
  total: number;
  serveMedia: boolean;
  focus: Ad | null;
  allowSimilar?: boolean;
  canRemove?: boolean;
  allowGenerate?: boolean;
}) {
  const reduce = useReducedMotion();
  const shareMotion = !reduce;
  const columns = useColumnCount();
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const assign = useRef<{ count: number; map: Map<string, number> }>({ count: 0, map: new Map() });
  const onRatio = useCallback((id: string, ratio: number) => {
    setRatios((current) => current[id] === ratio ? current : { ...current, [id]: ratio });
  }, []);
  const ratioOf = useCallback((ad: LibraryAd) => ratios[ad.id] ?? creativeRatio(ad), [ratios]);
  const [ads, setAds] = useState(initialAds);
  const slots = useCanvasSlots();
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
        ad.company = slot.headline || "Generating";
        ad.hook = slot.headline || "Generating";
        ad.width = slot.width || 1080;
        ad.height = slot.height || 1350;
      }
      return ad;
    });
    return [...lead, ...ads];
  }, [ads, slots]);
  const [opened, setOpened] = useState<Ad | null>(focus && filters.ad === focus.id ? focus : null);
  const [loading, setLoading] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ removalId: string; previous: LibraryAd[]; count: number } | null>(null);
  const pickAnchor = useRef(0);
  const adsRef = useRef(initialAds);
  const pageRef = useRef(1);
  const loadingRef = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const brief = filters.brief;
  const done = ads.length >= total;

  const choose = useCallback((ad: LibraryAd, shift: boolean) => {
    const ids = adsRef.current.map((item) => item.id);
    const index = ids.indexOf(ad.id);
    if (index < 0) return;
    if (shift) setPicked(idsBetween(ids, pickAnchor.current, index));
    else {
      setPicked((current) => toggleId(current, ad.id));
      pickAnchor.current = index;
    }
  }, []);

  const dropRemoved = useCallback((ids: string[]) => {
    const gone = new Set(ids);
    const next = adsRef.current.filter((item) => !gone.has(item.id));
    adsRef.current = next;
    setAds(next);
    setPicked((current) => current.filter((id) => !gone.has(id)));
    setOpened((current) => {
      if (current && gone.has(current.id)) {
        window.history.replaceState(null, "", href(filters, { ad: null, page: 1 }));
        return null;
      }
      return current;
    });
  }, [filters]);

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

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || !selecting) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      event.preventDefault();
      if (picked.length) setPicked([]);
      else setSelecting(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picked.length, selecting]);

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
      {canRemove && ads.length > 0 ? (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            data-select-mode
            aria-pressed={selecting}
            data-pressed={selecting}
            className="h-8 rounded-full bg-card px-3 text-xs ring-1 ring-border data-[pressed=true]:bg-foreground data-[pressed=true]:text-background"
            onClick={() => {
              setSelecting((current) => !current);
              setPicked([]);
              setRemoveError(null);
            }}
          >
            {selecting ? "Cancel" : "Select"}
          </button>
        </div>
      ) : null}
      {shown.length === 0 ? (
        <div className="py-16 text-sm text-muted-foreground">
          <p>Nothing in the library matches.</p>
          <Link href="/" className="mt-2 inline-block underline">Back to the full library</Link>
        </div>
      ) : (
        <div>
          {slots.length ? (
            <div className="mb-3 flex items-center justify-between text-sm">
              <p>{slots.some((slot) => slot.state !== "ready") ? `Building ${slots.filter((slot) => slot.state === "ready").length} of ${slots.length}` : `${slots.length} generated in the grid`}</p>
              <button type="button" className="underline" onClick={() => clearCanvas()}>Clear generated</button>
            </div>
          ) : null}
        <div className="flex items-start gap-3">
          {packed.map((column, index) => (
            <div key={index} className="flex min-w-0 flex-1 flex-col gap-3">
              {column.map((ad) => {
                const slot = slots.find((item) => item.id === ad.id);
                if (slot) {
                  return <GeneratedCard key={ad.id} slot={slot} onOpen={() => setEditing(ad.id)} />;
                }
                return (
                <AdCard
                  key={ad.id}
                  ad={ad}
                  hrefTo={href(filters, { ad: ad.id, page: 1 })}
                  serveMedia={serveMedia}
                  held={shareMotion && opened?.id === ad.id}
                  shareMotion={shareMotion}
                  ratio={ratioOf(ad)}
                  reserved={Boolean((ad.width && ad.height) || ratios[ad.id])}
                  onOpen={openNow}
                  onSelect={choose}
                  onRatio={onRatio}
                  allowSimilar={allowSimilar}
                  allowGenerate={allowGenerate}
                  selecting={selecting}
                  selected={picked.includes(ad.id)}
                />
                );
              })}
              {loading ? [0, 1].map((ghost) => (
                <GhostCard key={ghost} ratio={GHOST_RATIOS[(index + ghost) % GHOST_RATIOS.length]} />
              )) : null}
            </div>
          ))}
        </div>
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
        allowSimilar={allowSimilar}
        allowGenerate={allowGenerate}
        removing={removing}
        onRemove={canRemove ? (ad) => void removeAds([ad]) : undefined}
        onClose={closeNow}
        onStep={(delta) => void step(delta)}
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
      {selecting && !undo ? (
        <div
          data-remove-bar
          className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-card px-4 py-2 text-sm shadow-lg ring-1 ring-foreground/15"
        >
          <span>{picked.length} selected</span>
          <button
            type="button"
            data-remove-library
            disabled={!picked.length || removing}
            className="h-8 rounded-full bg-foreground px-3 text-xs font-medium text-background disabled:opacity-40"
            onClick={() => void removeAds(ads.filter((item) => picked.includes(item.id)))}
          >
            Remove from library
          </button>
        </div>
      ) : null}
    </LayoutGroup>
  );
}
