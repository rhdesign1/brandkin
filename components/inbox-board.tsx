"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { ActiveFilterBar, type ActiveFilter } from "@/components/active-filters";
import { Creative } from "@/components/creative";
import { Button } from "@/components/primitives";
import { advertiserStatus, companyKey, type AdvertiserReview } from "@/lib/advertisers";
import { isLowQuality } from "@/lib/image-quality";
import { isSlop } from "@/lib/slop";
import { groupBrands, type BrandGroup } from "@/lib/brand-groups";
import { isPositiveBenchmark } from "@/lib/benchmarks";
import type { Candidate, CandidateStatus } from "@/lib/candidates";
import { cardHeadline, creativeRatio, isOddAspect } from "@/lib/feed";
import { idsBetween, selectBrandCard, toggleId, triageSplit, unionIds } from "@/lib/inbox-select";
import { archetypeLabel, ARCHETYPE_FULL, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";
import { normalizeAd } from "@/lib/validate";

const BATCH = 50;

function asPreview(candidate: Candidate): Ad {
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

function thumbRatio(candidate: Candidate): number {
  if (candidate.width && candidate.height) return candidate.width / candidate.height;
  return creativeRatio({ format: candidate.format, mediaType: candidate.media_type });
}

type Batch = { id: string; title: string; items: Candidate[] };

function buildBatches(items: Candidate[]): Batch[] {
  const groups = new Map<string, Candidate[]>();
  for (const item of items) {
    const list = groups.get(item.platform) ?? [];
    list.push(item);
    groups.set(item.platform, list);
  }
  const batches: Batch[] = [];
  for (const [platform, list] of groups) {
    const pages = Math.ceil(list.length / BATCH);
    for (let index = 0; index < list.length; index += BATCH) {
      const slice = list.slice(index, index + BATCH);
      const page = Math.floor(index / BATCH) + 1;
      batches.push({
        id: `${platform}-${page}`,
        title: pages > 1 ? `${platform} · ${index + 1}–${index + slice.length}` : platform,
        items: slice,
      });
    }
  }
  return batches;
}

type Snap = { candidate: Candidate; index: number };
type Undo = { approve: Snap[]; reject: Snap[]; reviews?: AdvertiserReview[] };
type ScrollAnchor = { id: string | null; offset: number; y: number };

function captureAnchor(removing: Set<string>): ScrollAnchor {
  const y = window.scrollY;
  const nodes = document.querySelectorAll<HTMLElement>("[data-candidate-id]");
  for (const el of nodes) {
    const id = el.dataset.candidateId ?? "";
    if (!id || removing.has(id)) continue;
    const top = el.getBoundingClientRect().top + window.scrollY;
    if (top + el.offsetHeight > y + 4) return { id, offset: top - y, y };
  }
  return { id: null, offset: 0, y };
}

export function InboxBoard({
  candidates,
  reviews = [],
  status,
  serveMedia,
  filterChips = [],
  clearFiltersHref = "/inbox",
}: {
  candidates: Candidate[];
  reviews?: AdvertiserReview[];
  status: CandidateStatus;
  serveMedia: boolean;
  filterChips?: ActiveFilter[];
  clearFiltersHref?: string;
}) {
  const reduce = useReducedMotion();
  const [items, setItems] = useState(candidates);
  const [mode, setMode] = useState<"compact" | "detailed">("compact");
  const [pick, setPick] = useState<"good" | "bad">("good");
  const [view, setView] = useState<"brands" | "cards">("brands");
  const [brandFilter, setBrandFilter] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<Record<string, number>>({});
  const [focus, setFocus] = useState(0);
  const [anchor, setAnchor] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [passIds, setPassIds] = useState<string[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(8);
  const pendingScroll = useRef<ScrollAnchor | null>(null);
  const skipFocusScroll = useRef(false);
  const queue = useRef(Promise.resolve());
  const inflight = useRef(new Set<string>());
  const cancelled = useRef(new Set<string>());

  const seenCandidates = useRef(candidates);
  useEffect(() => {
    if (seenCandidates.current === candidates) return;
    seenCandidates.current = candidates;
    setItems(candidates);
  }, [candidates]);

  useEffect(() => {
    setFocus(0);
    setAnchor(0);
    setSelected([]);
    setUndo(null);
    setPick("good");
  }, [status]);

  const scoped = useMemo(
    () => (brandFilter ? items.filter((item) => companyKey(item.company) === brandFilter) : items),
    [brandFilter, items],
  );
  const batches = useMemo(() => buildBatches(scoped), [scoped]);
  const groups = useMemo(() => groupBrands(items, reviews), [items, reviews]);
  const showBrandGrid = view === "brands" && !brandFilter;
  const visual = useMemo(
    () => (showBrandGrid ? groups.flatMap((group) => group.items) : batches.flatMap((batch) => batch.items)),
    [batches, groups, showBrandGrid],
  );
  const visualIds = useMemo(() => visual.map((item) => item.id), [visual]);

  useEffect(() => {
    const node = bar.current;
    const root = node?.parentElement;
    if (!node || !root) return;
    const apply = () => root.style.setProperty("--inbox-bar", `${node.offsetHeight}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [filterChips.length]);

  useEffect(() => {
    const node = grid.current;
    if (!node) return;
    const read = () => {
      const count = getComputedStyle(node).gridTemplateColumns.split(" ").filter(Boolean).length;
      setColumns(Math.max(1, count));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [mode, items.length, view, brandFilter]);

  const selectedIds = useMemo(() => new Set(selected), [selected]);
  const goodSplit = useMemo(
    () => triageSplit(visualIds, selected),
    [selected, visualIds],
  );
  const oddIds = useMemo(
    () => items.filter((item) => isOddAspect(item.width, item.height)).map((item) => item.id),
    [items],
  );
  const lowIds = useMemo(
    () => items.filter((item) => isLowQuality(item.image_quality_flags ?? [])).map((item) => item.id),
    [items],
  );
  const slopIds = useMemo(
    () => items.filter((item) => isSlop(item.slop_score)).map((item) => item.id),
    [items],
  );

  useLayoutEffect(() => {
    const saved = pendingScroll.current;
    if (!saved) return;
    pendingScroll.current = null;
    if (saved.id) {
      const el = document.querySelector<HTMLElement>(`[data-candidate-id="${CSS.escape(saved.id)}"]`);
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, Math.max(0, top - saved.offset));
        return;
      }
    }
    window.scrollTo(0, saved.y);
  }, [items]);

  useEffect(() => {
    if (skipFocusScroll.current) {
      skipFocusScroll.current = false;
      return;
    }
    document.querySelector<HTMLElement>("[data-inbox-focus='true']")?.scrollIntoView({ block: "nearest" });
  }, [focus]);

  const postInbox = useCallback(async (body: Record<string, unknown>) => {
    const response = await fetch("/api/inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, note: note.trim() || null }),
    });
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) throw new Error(payload.error || "Could not update.");
    setError(null);
  }, [note]);

  const suggestFor = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const response = await fetch("/api/inbox/similar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    if (!response.ok) return;
    const payload = (await response.json()) as { matches?: { id: string; similarity: number }[] };
    setSuggested((current) => {
      const next = { ...current };
      for (const match of payload.matches ?? []) {
        if (!ids.includes(match.id)) next[match.id] = match.similarity;
      }
      return next;
    });
  }, []);

  const snapshotsFor = useCallback((ids: string[]): Snap[] => {
    const idSet = new Set(ids);
    const snapshots: Snap[] = [];
    items.forEach((candidate, index) => {
      if (idSet.has(candidate.id)) snapshots.push({ candidate, index });
    });
    return snapshots;
  }, [items]);

  const enqueue = useCallback((task: () => Promise<void>) => {
    const run = queue.current.then(task, task);
    queue.current = run.then(() => undefined, () => undefined);
    return run;
  }, []);

  const putBack = useCallback((snaps: Snap[]) => {
    setItems((current) => {
      const have = new Set(current.map((item) => item.id));
      const next = current.slice();
      for (const entry of [...snaps].sort((a, b) => a.index - b.index)) {
        if (have.has(entry.candidate.id)) continue;
        next.splice(Math.min(entry.index, next.length), 0, entry.candidate);
        have.add(entry.candidate.id);
      }
      return next;
    });
  }, []);

  const beginPass = useCallback((removing: string[], nextUndo: Undo) => {
    const idSet = new Set(removing);
    for (const id of removing) cancelled.current.delete(id);
    pendingScroll.current = captureAnchor(idSet);
    skipFocusScroll.current = true;
    setPassIds((current) => [...new Set([...current, ...removing])]);
    setSelected((current) => current.filter((id) => !idSet.has(id)));
    setUndo(nextUndo);
    window.setTimeout(() => {
      const drop = new Set(removing.filter((id) => !cancelled.current.has(id)));
      if (!drop.size) return;
      setItems((current) => current.filter((candidate) => !drop.has(candidate.id)));
      setPassIds((current) => current.filter((id) => !drop.has(id)));
    }, reduce ? 0 : 160);
  }, [reduce]);

  const commit = useCallback(async (ids: string[], nextUndo: Undo, body: Record<string, unknown>) => {
    const fresh = ids.filter((id) => !inflight.current.has(id));
    if (!fresh.length || status !== "pending") return;
    for (const id of fresh) inflight.current.add(id);
    const scoped: Undo = {
      approve: nextUndo.approve.filter((entry) => fresh.includes(entry.candidate.id)),
      reject: nextUndo.reject.filter((entry) => fresh.includes(entry.candidate.id)),
      reviews: nextUndo.reviews,
    };
    setError(null);
    beginPass(fresh, scoped);
    try {
      await enqueue(() => postInbox(body));
    } catch (caught) {
      for (const id of fresh) cancelled.current.add(id);
      putBack([...scoped.approve, ...scoped.reject]);
      setPassIds((current) => current.filter((id) => !fresh.includes(id)));
      setUndo((current) => (current === scoped ? null : current));
      setError(caught instanceof Error ? caught.message : "Could not update.");
    } finally {
      for (const id of fresh) inflight.current.delete(id);
    }
  }, [beginPass, enqueue, postInbox, putBack, status]);

  const confirmApproveOnly = useCallback((ids: string[]) => {
    const snaps = snapshotsFor(ids);
    if (!snaps.length) return;
    void commit(snaps.map((entry) => entry.candidate.id), { approve: snaps, reject: [] }, { action: "approve", ids: snaps.map((entry) => entry.candidate.id) });
  }, [commit, snapshotsFor]);

  const confirmGood = useCallback(() => {
    const split = triageSplit(visualIds, selected);
    const approve = snapshotsFor(split.approve);
    const reject = snapshotsFor(split.reject);
    if (!approve.length) return;
    const ids = [...approve, ...reject].map((entry) => entry.candidate.id);
    void commit(ids, { approve, reject }, { action: "triage", approve: approve.map((entry) => entry.candidate.id), reject: reject.map((entry) => entry.candidate.id) });
  }, [commit, selected, snapshotsFor, visualIds]);

  const confirmBad = useCallback((action: "approve" | "reject") => {
    const ids = action === "reject" ? [...new Set([...selected, ...Object.keys(suggested)])] : selected;
    const snaps = snapshotsFor(ids);
    if (!snaps.length) return;
    const fresh = snaps.map((entry) => entry.candidate.id);
    void commit(fresh, action === "approve" ? { approve: snaps, reject: [] } : { approve: [], reject: snaps }, { action, ids: fresh });
    if (action === "reject") {
      setSuggested({});
      void suggestFor(fresh);
    }
  }, [commit, selected, snapshotsFor, suggestFor, suggested]);

  const blockBrand = useCallback((group: BrandGroup<Candidate>) => {
    const snaps = snapshotsFor(group.items.map((item) => item.id));
    if (!snaps.length) return;
    const ids = snaps.map((entry) => entry.candidate.id);
    void commit(ids, {
      approve: [],
      reject: snaps,
      reviews: [{ company_key: group.key, company: group.company, status: group.status }],
    }, {
      action: "brands",
      allow: [],
      block: [{ company_key: group.key, company: group.company, status: "block" }],
    });
  }, [commit, snapshotsFor]);

  const undoLast = useCallback(async () => {
    if (!undo) return;
    const last = undo;
    const snaps = [...last.approve, ...last.reject];
    const ids = snaps.map((entry) => entry.candidate.id);
    for (const id of ids) cancelled.current.add(id);
    setPassIds((current) => current.filter((id) => !ids.includes(id)));
    setUndo(null);
    putBack(snaps);
    try {
      await enqueue(() => postInbox({ action: "restore", ids, reviews: last.reviews ?? [] }));
    } catch (caught) {
      const idSet = new Set(ids);
      setItems((current) => current.filter((candidate) => !idSet.has(candidate.id)));
      setUndo(last);
      setError(caught instanceof Error ? caught.message : "Could not undo.");
    }
  }, [enqueue, postInbox, putBack, undo]);

  const undoRef = useRef(undoLast);
  const stateRef = useRef({ visualIds, focus, selected, columns, status });
  undoRef.current = undoLast;
  stateRef.current = { visualIds, focus, selected, columns, status };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      const { visualIds: ids, focus: index, columns: cols, status: queue } = stateRef.current;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        void undoRef.current();
        return;
      }
      if (document.querySelector("[role='dialog']")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setSelected([]);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setFocus((value) => Math.min(ids.length - 1, value + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setFocus((value) => Math.max(0, value - 1));
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setFocus((value) => Math.min(ids.length - 1, value + cols));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setFocus((value) => Math.max(0, value - cols));
      } else if (queue === "pending" && (event.key === "x" || event.key === "X" || event.key === "Backspace")) {
        event.preventDefault();
        const id = ids[Math.min(index, Math.max(ids.length - 1, 0))];
        if (!id) return;
        setSelected((current) => toggleId(current, id));
        setAnchor(index);
      } else if (event.key === "z" || event.key === "Z") {
        event.preventDefault();
        void undoRef.current();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function selectAt(index: number, event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) {
    const id = visual[index]?.id;
    if (!id || status !== "pending") {
      setFocus(index);
      return;
    }
    if (!event.shiftKey && suggested[id] != null && !selected.includes(id)) {
      setSuggested((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      setFocus(index);
      setAnchor(index);
      return;
    }
    if (event.shiftKey) {
      setSelected(idsBetween(visualIds, anchor, index));
    } else {
      setSelected((current) => toggleId(current, id));
      setAnchor(index);
    }
    setFocus(index);
  }

  let flatIndex = 0;
  const pending = status === "pending";
  const showCards = !showBrandGrid;

  return (
    <div>
      <div
        ref={bar}
        data-inbox-bar
        className="sticky top-0 z-30 mb-3 border-b border-foreground/10 bg-background/70 backdrop-blur-md"
      >
        <ActiveFilterBar chips={filterChips} clearHref={clearFiltersHref} sticky={false} />
        <div className="flex flex-wrap items-center gap-2 py-2">
        <div className="flex rounded-full bg-muted p-0.5 text-xs" data-view={view}>
          <button type="button" data-view-mode="brands" data-on={view === "brands" && !brandFilter} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => { setView("brands"); setBrandFilter(null); }}>Brands</button>
          <button type="button" data-view-mode="cards" data-on={view === "cards" || Boolean(brandFilter)} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => { setView("cards"); setBrandFilter(null); }}>Cards</button>
        </div>
        {brandFilter ? (
          <Button type="button" size="sm" variant="outline" onClick={() => { setBrandFilter(null); setView("brands"); }}>All brands</Button>
        ) : null}
        {showCards ? (
          <div className="flex rounded-full bg-muted p-0.5 text-xs" data-pick={pick}>
            <button type="button" data-pick-mode="good" data-on={pick === "good"} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => { setPick("good"); setSelected([]); }}>Pick good</button>
            <button type="button" data-pick-mode="bad" data-on={pick === "bad"} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => { setPick("bad"); setSelected([]); }}>Pick bad</button>
          </div>
        ) : null}
        {showCards ? (
          <div className="flex rounded-full bg-muted p-0.5 text-xs">
            <button type="button" data-on={mode === "compact"} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => setMode("compact")}>Compact</button>
            <button type="button" data-on={mode === "detailed"} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => setMode("detailed")}>Detailed</button>
          </div>
        ) : null}
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Optional note"
          aria-label="Review note"
          className="h-8 w-40 rounded-lg border border-input bg-card px-2 text-sm"
        />
        {showCards ? (
          <>
            <p data-selected-count className="text-sm tabular-nums">{selected.length} {pick === "good" ? "keepers" : "selected"}</p>
            <Button type="button" size="sm" variant="outline" disabled={!pending || visualIds.length === 0} onClick={() => setSelected(visualIds)}>
              Select all
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={!pending || visualIds.length === 0 || !visual[focus]?.company} onClick={() => {
              const company = visual.find((item) => item.id === (selected[0] ?? visual[focus]?.id))?.company;
              if (!company) return;
              const key = companyKey(company);
              setSelected((current) => unionIds(current, visual.filter((item) => companyKey(item.company) === key).map((item) => item.id)));
            }}>
              Select all from this brand
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={selected.length === 0} onClick={() => setSelected([])}>
              Clear
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={lowIds.length === 0} onClick={() => { setView("cards"); setBrandFilter(null); setPick("bad"); setSelected(lowIds); }}>
              Low quality{lowIds.length ? ` (${lowIds.length})` : ""}
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={slopIds.length === 0} onClick={() => { setView("cards"); setBrandFilter(null); setPick("bad"); setSelected(slopIds); }}>
              Slop{slopIds.length ? ` (${slopIds.length})` : ""}
            </Button>
            {pick === "bad" ? (
              <>
                <Button type="button" size="sm" variant="outline" disabled={!selected.length} onClick={() => void suggestFor(selected)}>
                  Mark similar
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={!pending || oddIds.length === 0} onClick={() => setSelected((current) => unionIds(current, oddIds))}>
                  Odd formats{oddIds.length ? ` (${oddIds.length})` : ""}
                </Button>
              </>
            ) : null}
            {pick === "good" ? (
              <>
                <Button type="button" size="sm" data-confirm="approve" disabled={!pending || selected.length === 0} onClick={() => void confirmApproveOnly(selected)}>
                  Approve {selected.length}
                </Button>
                <Button type="button" size="sm" variant="outline" data-confirm="reject-rest" disabled={!pending || selected.length === 0} onClick={() => void confirmGood()}>
                  Approve {selected.length}, reject {goodSplit.reject.length}
                </Button>
              </>
            ) : (
              <>
                <Button type="button" size="sm" data-confirm="reject" disabled={!pending || (selected.length === 0 && Object.keys(suggested).length === 0)} onClick={() => void confirmBad("reject")}>
                  Confirm reject
                </Button>
                <Button type="button" size="sm" variant="outline" data-confirm="approve" disabled={!pending || selected.length === 0} onClick={() => void confirmBad("approve")}>
                  Approve selected
                </Button>
              </>
            )}
            <p className="text-xs text-muted-foreground">
              {pick === "good"
                ? "Approve selected publishes only the marked cards. The other button also rejects the rest."
                : "Clicks mark rejects. Confirm writes that set. Esc clears."}
            </p>
          </>
        ) : (
          <>
            <p data-selected-count className="text-sm tabular-nums">{selected.length} selected</p>
            <Button type="button" size="sm" data-confirm="approve" disabled={!pending || selected.length === 0} onClick={() => void confirmApproveOnly(selected)}>
              Approve selected
            </Button>
            <Button type="button" size="sm" variant="outline" data-confirm="reject-rest" disabled={!pending || selected.length === 0} onClick={() => void confirmGood()}>
              Approve + reject rest
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={selected.length === 0} onClick={() => setSelected([])}>
              Clear
            </Button>
            <p className="text-xs text-muted-foreground">Click a card to mark that brand. Click a marked card to drop just that ad. Option-click marks one card. Approve selected leaves the rest pending.</p>
          </>
        )}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
      </div>
      {showCards ? null : (
        <div
          ref={grid}
          data-brand-grid
          className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10"
        >
          {groups.flatMap((group) => [
              <div key={`${group.key}-label`} data-brand={group.key} className="col-span-full flex items-center gap-2 pt-3">
                <p className="text-xs font-medium tracking-tight">{group.company}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">{group.items.length}{group.taste == null ? "" : ` · taste ${group.taste.toFixed(2)}`}</p>
                {pending ? (
                  <button
                    type="button"
                    data-block-brand={group.key}
                    disabled={!pending || group.items.length === 0}
                    className="rounded-full px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border disabled:opacity-40"
                    onClick={() => void blockBrand(group)}
                  >
                    Block
                  </button>
                ) : null}
              </div>,
              ...group.items.map((candidate) => {
                const index = visual.findIndex((item) => item.id === candidate.id);
                const marked = selectedIds.has(candidate.id);
                const kept = marked;
                const ratio = thumbRatio(candidate);
                const leaving = passIds.includes(candidate.id);
                const brandIds = group.items.map((item) => item.id);
                return (
                  <motion.article
                    key={candidate.id}
                    data-candidate-id={candidate.id}
                    data-inbox-focus={index === focus}
                    data-kept={kept}
                    className="group relative"
                    animate={leaving && !reduce ? { opacity: 0, scale: 0.96 } : { opacity: 1, scale: 1 }}
                    transition={reduce ? { duration: 0 } : { duration: 0.16 }}
                    onClick={(event) => {
                      if (!pending) return;
                      setSelected((current) => selectBrandCard(current, candidate.id, brandIds, event.altKey));
                      setFocus(index);
                      setAnchor(index);
                    }}
                  >
                    <div
                      className="relative overflow-hidden rounded-lg bg-muted ring-1 ring-transparent data-[kept=true]:ring-2 data-[kept=true]:ring-emerald-400"
                      data-kept={kept}
                    >
                      <div className="relative w-full" style={{ aspectRatio: ratio }}>
                        <div className="absolute inset-0">
                          <Creative ad={asPreview(candidate)} serveMedia={serveMedia} fit="cover" />
                        </div>
                        {isSlop(candidate.slop_score) ? (
                          <span className="absolute top-1 left-1 rounded-full bg-fuchsia-500/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase">Slop</span>
                        ) : isLowQuality(candidate.image_quality_flags ?? []) ? (
                          <span className="absolute top-1 left-1 rounded-full bg-amber-500/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase">Low quality</span>
                        ) : isOddAspect(candidate.width, candidate.height) ? (
                          <span className="absolute top-1 left-1 rounded-full bg-foreground/85 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-background uppercase">Odd format</span>
                        ) : null}
                        {isPositiveBenchmark(candidate.company) ? (
                          <span className="absolute bottom-1 left-1 rounded-full bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase">Fast track</span>
                        ) : null}
                        {marked ? (
                          <span className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-emerald-500 text-white">
                            <Check className="size-3.5" strokeWidth={2.5} />
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <p className="mt-1 truncate text-[10px] text-muted-foreground">{cardHeadline(candidate.hook, candidate.format)}</p>
                  </motion.article>
                );
              }),
          ])}
        </div>
      )}
      {items.length === 0 ? (
        <p className="py-16 text-sm text-muted-foreground">Nothing in this queue.</p>
      ) : null}
      {showCards ? batches.map((batch) => (
        <section key={batch.id} className="mb-6">
          <div className="sticky top-[var(--inbox-bar,3rem)] z-20 mb-2 flex items-center justify-between gap-3 border-b border-foreground/10 bg-background/70 py-2 backdrop-blur-md">
            <h2 className="text-xs tracking-widest text-muted-foreground uppercase">{batch.title}</h2>
          </div>
          <div
            ref={batch.id === batches[0]?.id ? grid : undefined}
            className={mode === "compact"
              ? "grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10"
              : "grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3"}
          >
            {batch.items.map((candidate) => {
              const index = flatIndex;
              flatIndex += 1;
              const on = index === focus;
              const marked = selectedIds.has(candidate.id);
              const kept = pick === "good" && marked;
              const dropped = pick === "bad" && marked;
              const queuedBlock = advertiserStatus(candidate.company) === "block" && !kept;
              const hint = suggested[candidate.id];
              const hinted = hint != null && !marked;
              const odd = isOddAspect(candidate.width, candidate.height);
              const ratio = thumbRatio(candidate);
              const leaving = passIds.includes(candidate.id);
              return (
                <motion.article
                  key={candidate.id}
                  data-candidate-id={candidate.id}
                  data-inbox-focus={on}
                  data-marked={dropped || queuedBlock}
                  data-kept={kept}
                  data-suggested={hinted}
                  className="group relative"
                  animate={leaving && !reduce ? { opacity: 0, scale: 0.96 } : { opacity: 1, scale: 1 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.16 }}
                  onClick={(event) => selectAt(index, event)}
                >
                  <div
                    className="relative overflow-hidden rounded-lg bg-muted ring-1 ring-transparent data-[kept=true]:ring-2 data-[kept=true]:ring-emerald-400 data-[marked=true]:opacity-50 data-[marked=true]:ring-2 data-[marked=true]:ring-red-500 data-[suggested=true]:ring-2 data-[suggested=true]:ring-amber-400 data-[on=true]:ring-foreground"
                    data-on={on && !marked && !queuedBlock && !hinted}
                    data-marked={dropped || queuedBlock}
                    data-kept={kept}
                    data-suggested={hinted}
                  >
                    <div className="relative w-full" style={{ aspectRatio: ratio }}>
                      <div className="absolute inset-0">
                        <Creative ad={asPreview(candidate)} serveMedia={serveMedia} fit="cover" />
                      </div>
                      {isSlop(candidate.slop_score) ? (
                        <span className="absolute top-1 left-1 rounded-full bg-fuchsia-500/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase">
                          Slop
                        </span>
                      ) : isLowQuality(candidate.image_quality_flags ?? []) ? (
                        <span className="absolute top-1 left-1 rounded-full bg-amber-500/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase">
                          Low quality
                        </span>
                      ) : odd ? (
                        <span className="absolute top-1 left-1 rounded-full bg-foreground/85 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-background uppercase">
                          Odd format
                        </span>
                      ) : null}
                      {isPositiveBenchmark(candidate.company) ? (
                        <span className="absolute bottom-1 left-1 rounded-full bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase">
                          Fast track
                        </span>
                      ) : null}
                      {hinted ? (
                        <span className="absolute bottom-1 right-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-medium text-black">
                          {Math.round(hint * 100)}%
                        </span>
                      ) : advertiserStatus(candidate.company) === "block" && !(pick === "good" && marked) ? (
                        <span className="absolute bottom-1 right-1 rounded-full bg-red-500/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white uppercase">
                          Blocked
                        </span>
                      ) : null}
                      {marked ? (
                        <span className={`absolute top-1 right-1 grid size-6 place-items-center rounded-full text-white ${kept ? "bg-emerald-500" : "bg-red-500"}`}>
                          <Check className="size-3.5" strokeWidth={2.5} />
                        </span>
                      ) : pending ? (
                        <button
                          type="button"
                          aria-label={pick === "good" ? `Keep ${candidate.company}` : `Mark ${candidate.company}`}
                          className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-foreground/80 text-xs text-background opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelected((current) => toggleId(current, candidate.id));
                            setAnchor(index);
                            setFocus(index);
                          }}
                        >
                          {pick === "good" ? "+" : "×"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {mode === "compact" ? (
                    <p className="mt-1 truncate text-[10px] text-muted-foreground">{candidate.company}</p>
                  ) : (
                    <div className="mt-2 flex flex-col gap-2">
                      <p className="text-sm font-medium tracking-tight">{candidate.company}</p>
                      <p className="line-clamp-3 text-sm leading-snug">{cardHeadline(candidate.hook, candidate.format)}</p>
                      <div className="flex flex-wrap gap-1 text-[10px]">
                        <span className="rounded-full bg-muted px-1.5 py-0.5" title={candidate.archetype_no ? ARCHETYPE_FULL[candidate.archetype_no] : "Untagged"}>{archetypeLabel(candidate.archetype_no)}</span>
                        {candidate.hook_type ? <span className="rounded-full bg-muted px-1.5 py-0.5" title={valueTitle("hook_type", candidate.hook_type)}>{valueLabel("hook_type", candidate.hook_type)}</span> : null}
                      </div>
                      {candidate.why_good ? <p className="text-xs text-muted-foreground">{candidate.why_good}</p> : null}
                      <a className="text-xs underline" href={candidate.source_url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>Source</a>
                    </div>
                  )}
                </motion.article>
              );
            })}
          </div>
        </section>
      )) : null}
      {undo ? (
        <div
          role="status"
          data-undo-toast
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-card px-4 py-2 text-sm shadow-lg ring-1 ring-foreground/15"
        >
          <span>
            {[
              undo.approve.length ? `Approved ${undo.approve.length}` : "",
              undo.reject.length ? `Rejected ${undo.reject.length}` : "",
            ].filter(Boolean).join(", ")}
          </span>
          <button type="button" className="font-medium underline" onClick={() => void undoLast()}>Undo</button>
        </div>
      ) : null}
    </div>
  );
}
