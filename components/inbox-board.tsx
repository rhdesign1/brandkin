"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { EmptyState } from "@/components/empty-state";
import { ActionBar, Button, Chip, StatusBadge, Tag } from "@wideset/react";
import type { ActiveFilter } from "@/components/active-filters";
import { Creative } from "@/components/creative";
import type { AdvertiserReview } from "@/lib/advertisers";
import { isLowQuality } from "@/lib/image-quality";
import { groupBrands } from "@/lib/brand-groups";
import type { Candidate, CandidateStatus } from "@/lib/candidates";
import { creativeRatio } from "@/lib/feed";
import { selectBrandCard, toggleId, triageSplit } from "@/lib/inbox-select";
import type { Ad } from "@/lib/types";
import { normalizeAd } from "@/lib/validate";

const ApprovedIcon = hi(Tick02Icon);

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
}: {
  candidates: Candidate[];
  reviews?: AdvertiserReview[];
  status: CandidateStatus;
  serveMedia: boolean;
  filterChips?: ActiveFilter[];
}) {
  const reduce = useReducedMotion();
  const router = useRouter();
  const [items, setItems] = useState(candidates);
  const [focus, setFocus] = useState(0);
  const [anchor, setAnchor] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [passIds, setPassIds] = useState<string[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(8);
  const [visibleCount, setVisibleCount] = useState(80);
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
    setVisibleCount(80);
  }, [status]);

  const groups = useMemo(() => groupBrands(items, reviews), [items, reviews]);
  const visual = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const brandIds = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const group of groups) {
      const ids = group.items.map((item) => item.id);
      for (const id of ids) map.set(id, ids);
    }
    return map;
  }, [groups]);
  const visualIds = useMemo(() => visual.map((item) => item.id), [visual]);
  const pendingIds = useMemo(
    () => visual.filter((item) => item.status === "pending").map((item) => item.id),
    [visual],
  );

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
    const node = more.current;
    if (!node || visibleCount >= visual.length) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setVisibleCount((current) => current + 80);
    }, { rootMargin: "800px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCount, visual.length]);

  useEffect(() => {
    const node = grid.current;
    if (!node) return;
    const read = () => {
      const width = node.clientWidth;
      const count = width >= 1100 ? 8 : width >= 860 ? 6 : width >= 560 ? 4 : 2;
      setColumns(count);
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [items.length]);

  const selectedIds = useMemo(() => new Set(selected), [selected]);
  const goodSplit = useMemo(
    () => triageSplit(pendingIds, selected),
    [pendingIds, selected],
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
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) throw new Error(payload.error || "Could not update.");
    setError(null);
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

  const confirmRest = useCallback(() => {
    const split = triageSplit(pendingIds, selected);
    const approve = snapshotsFor(split.approve);
    const reject = snapshotsFor(split.reject);
    if (!approve.length) return;
    const ids = [...approve, ...reject].map((entry) => entry.candidate.id);
    void commit(ids, { approve, reject }, {
      action: "triage",
      approve: approve.map((entry) => entry.candidate.id),
      reject: reject.map((entry) => entry.candidate.id),
    });
  }, [commit, pendingIds, selected, snapshotsFor]);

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
  const actionsRef = useRef({ approveOnly: () => {}, rejectRest: () => {} });
  undoRef.current = undoLast;
  stateRef.current = { visualIds, focus, selected, columns, status };
  actionsRef.current.approveOnly = () => { if (selected.length) confirmApproveOnly(selected); };
  actionsRef.current.rejectRest = () => confirmRest();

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
      if (queue === "pending" && event.key.toLowerCase() === "a" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        if (event.shiftKey) actionsRef.current.rejectRest();
        else actionsRef.current.approveOnly();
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

  const pending = status === "pending";
  const selectedCount = goodSplit.approve.length;
  const restCount = goodSplit.reject.length;
  const choosing = selectedCount > 0;

  return (
    <div className={pending ? "flex min-h-full flex-1 flex-col pb-24" : "flex min-h-full flex-1 flex-col"}>
      <div ref={bar} data-inbox-bar className="sticky top-0 z-30">
        {filterChips.length ? (
          <div className="flex flex-wrap gap-ws-4 bg-white py-ws-4">
            {filterChips.map((chip) => (
              <Chip key={chip.key} size="sm" variant="secondary">
                <Chip.Label>{chip.label}</Chip.Label>
                <Chip.IconButton aria-label={`Remove ${chip.label}`} onClick={() => router.push(chip.href)} />
              </Chip>
            ))}
          </div>
        ) : null}
      </div>
      {visual.length === 0 ? (
        <EmptyState
          title="Nothing in this queue"
          art="drawer"
          description="Ads you add will wait here until they are ready for the library."
        />
      ) : (
        <div
          ref={grid}
          data-inbox-wall
          className="w-full"
          style={{ columnCount: columns, columnGap: 8 }}
        >
          {visual.slice(0, visibleCount).map((candidate, index) => {
            const marked = selectedIds.has(candidate.id);
            const leaving = passIds.includes(candidate.id);
            const low = isLowQuality(candidate.image_quality_flags ?? []);
            const className = `mb-2 break-inside-avoid rounded-ws-control-md ${marked ? "outline outline-2 outline-offset-2 outline-ws-dynamic-primary-strong-default" : ""}`;
            const onClick = (event: MouseEvent) => {
              if (!pending) return;
              setSelected((current) => selectBrandCard(current, candidate.id, brandIds.get(candidate.id) ?? [candidate.id], event.altKey));
              setFocus(index);
              setAnchor(index);
            };
            const card = (
              <>
                <div
                  className="relative overflow-hidden rounded-md bg-muted"
                  style={{ aspectRatio: thumbRatio(candidate) }}
                >
                  <div className="absolute inset-0">
                    <Creative ad={asPreview(candidate)} serveMedia={serveMedia} fit="cover" lazy={index >= columns} priority={index < columns} />
                  </div>
                  <span className="absolute bottom-1 left-1 max-w-[calc(100%-8px)]">
                    <Tag size="sm" shape="rounded" color="secondary" truncate>
                      {candidate.company || "Unknown"}
                    </Tag>
                  </span>
                  {low ? (
                    <span className="absolute top-1 left-1">
                      <StatusBadge color="notice" size="sm" shape="rounded">Low quality</StatusBadge>
                    </span>
                  ) : null}
                  {marked ? (
                    <span className="absolute top-1 right-1">
                      <StatusBadge color="positive" emphasis="high" size="sm" shape="rounded" role="img" aria-label="Selected">
                        <StatusBadge.Icon icon={ApprovedIcon} />
                      </StatusBadge>
                    </span>
                  ) : null}
                </div>
              </>
            );
            if (leaving && !reduce) {
              return (
                <motion.article key={candidate.id} data-candidate-id={candidate.id} data-inbox-focus={index === focus} data-selected={marked} className={className} animate={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={onClick}>
                  {card}
                </motion.article>
              );
            }
            return (
              <article
                key={candidate.id}
                data-candidate-id={candidate.id}
                data-inbox-focus={index === focus}
                data-selected={marked}
                className={className}
                onClick={onClick}
              >
                {card}
              </article>
            );
          })}
        </div>
      )}
      {visibleCount < visual.length ? <div ref={more} className="h-px" /> : null}
      {pending ? (
        <ActionBar
          data-inbox-actions
          isOpen={choosing}
          amountSelected={selectedCount}
          onClose={() => setSelected([])}
          closeAriaLabel="Clear"
        >
          {error ? <p className="text-sm text-ws-semantic-negative">{error}</p> : null}
          <Button type="button" preset="ghost" variant="secondary" size="sm" disabled={!choosing} onClick={() => setSelected([])}>
            Clear
          </Button>
          <Button type="button" preset="border" variant="secondary" size="sm" data-confirm="approve" disabled={!choosing} onClick={() => confirmApproveOnly(selected)}>
            Approve {selectedCount} only
          </Button>
          <Button type="button" size="sm" data-confirm="reject-rest" disabled={!choosing} onClick={() => confirmRest()}>
            Approve {selectedCount}, reject the other {restCount}
          </Button>
        </ActionBar>
      ) : null}
      {undo ? (
        <div
          role="status"
          data-undo-toast
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-card px-4 py-2 text-sm shadow-lg ring-1 ring-foreground/15"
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
