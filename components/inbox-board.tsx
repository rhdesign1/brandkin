"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Creative } from "@/components/creative";
import { Button } from "@/components/primitives";
import type { Candidate, CandidateStatus } from "@/lib/candidates";
import { cardHeadline, creativeRatio, isOddAspect } from "@/lib/feed";
import { archetypeLabel, ARCHETYPE_FULL, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";
import { normalizeAd } from "@/lib/validate";

const spring = { type: "spring" as const, visualDuration: 0.22, bounce: 0.08 };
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

type Undo = { action: "approve" | "reject"; items: { candidate: Candidate; index: number }[] };

export function InboxBoard({
  candidates,
  status,
  serveMedia,
}: {
  candidates: Candidate[];
  status: CandidateStatus;
  serveMedia: boolean;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [items, setItems] = useState(candidates);
  const [mode, setMode] = useState<"compact" | "detailed">("compact");
  const [focus, setFocus] = useState(0);
  const [anchor, setAnchor] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(8);

  useEffect(() => {
    setItems(candidates);
  }, [candidates]);

  useEffect(() => {
    setFocus(0);
    setAnchor(0);
    setSelected([]);
  }, [status]);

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
  }, [mode, items.length]);

  const selectedIds = useMemo(() => new Set(selected), [selected]);
  const oddIds = useMemo(() => items.filter((item) => isOddAspect(item.width, item.height)).map((item) => item.id), [items]);

  const review = useCallback(async (action: "approve" | "reject" | "restore", ids: string[], snapshots?: Undo["items"]) => {
    if (!ids.length) return;
    const response = await fetch("/api/inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, action, note: note.trim() || null }),
    });
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      if (snapshots) {
        setItems((current) => {
          const next = current.slice();
          for (const entry of [...snapshots].sort((a, b) => a.index - b.index)) {
            next.splice(Math.min(entry.index, next.length), 0, entry.candidate);
          }
          return next;
        });
        setUndo((current) => current.slice(0, -1));
      }
      setError(payload.error || "Could not update.");
      return;
    }
    setError(null);
    router.refresh();
  }, [note, router]);

  const apply = useCallback((action: "approve" | "reject", ids: string[]) => {
    if (!ids.length || status !== "pending") return;
    const idSet = new Set(ids);
    const snapshots: Undo["items"] = [];
    stateRef.current.items.forEach((candidate, index) => {
      if (idSet.has(candidate.id)) snapshots.push({ candidate, index });
    });
    if (!snapshots.length) return;
    setItems((current) => current.filter((candidate) => !idSet.has(candidate.id)));
    setSelected((current) => current.filter((id) => !idSet.has(id)));
    setUndo((current) => [...current, { action, items: snapshots }]);
    void review(action, ids, snapshots);
  }, [review, status]);

  const undoLast = useCallback(() => {
    setUndo((current) => {
      const last = current[current.length - 1];
      if (!last) return current;
      setItems((itemsNow) => {
        const next = itemsNow.slice();
        for (const entry of [...last.items].sort((a, b) => a.index - b.index)) {
          next.splice(Math.min(entry.index, next.length), 0, entry.candidate);
        }
        return next;
      });
      void review("restore", last.items.map((entry) => entry.candidate.id));
      return current.slice(0, -1);
    });
  }, [review]);

  const applyRef = useRef(apply);
  const undoRef = useRef(undoLast);
  const stateRef = useRef({ items, focus, selected, columns });
  applyRef.current = apply;
  undoRef.current = undoLast;
  stateRef.current = { items, focus, selected, columns };

  useEffect(() => {
    const node = document.querySelector<HTMLElement>("[data-inbox-focus='true']");
    node?.scrollIntoView({ block: "nearest" });
  }, [focus, items.length]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      const { items: list, focus: index, selected: picked, columns: cols } = stateRef.current;
      const current = list[Math.min(index, Math.max(list.length - 1, 0))];
      const ids = picked.length ? picked : current ? [current.id] : [];
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undoRef.current();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setFocus((value) => Math.min(list.length - 1, value + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setFocus((value) => Math.max(0, value - 1));
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setFocus((value) => Math.min(list.length - 1, value + cols));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setFocus((value) => Math.max(0, value - cols));
      } else if (event.key === "x" || event.key === "X" || event.key === "Backspace") {
        event.preventDefault();
        applyRef.current("reject", ids);
      } else if (event.key === "a" || event.key === "A" || event.key === "Enter") {
        event.preventDefault();
        applyRef.current("approve", ids);
      } else if (event.key === "z" || event.key === "Z") {
        event.preventDefault();
        undoRef.current();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const batches = useMemo(() => buildBatches(items), [items]);
  let flatIndex = 0;

  function selectAt(index: number, event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) {
    if (event.shiftKey) {
      const start = Math.min(anchor, index);
      const end = Math.max(anchor, index);
      setSelected(items.slice(start, end + 1).map((item) => item.id));
    } else if (event.metaKey || event.ctrlKey) {
      const id = items[index]?.id;
      if (!id) return;
      setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
      setAnchor(index);
    } else {
      setAnchor(index);
    }
    setFocus(index);
  }

  if (!items.length) {
    return <p className="py-16 text-sm text-muted-foreground">Nothing in this queue.</p>;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex rounded-full bg-muted p-0.5 text-xs">
          <button type="button" data-on={mode === "compact"} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => setMode("compact")}>Compact</button>
          <button type="button" data-on={mode === "detailed"} className="rounded-full px-2.5 py-1 data-[on=true]:bg-card" onClick={() => setMode("detailed")}>Detailed</button>
        </div>
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Optional note"
          aria-label="Review note"
          className="h-8 w-40 rounded-lg border border-input bg-card px-2 text-sm"
        />
        <Button type="button" size="sm" variant="outline" disabled={status !== "pending" || selected.length === 0} onClick={() => apply("reject", selected)}>
          Reject selected{selected.length ? ` ${selected.length}` : ""}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={status !== "pending" || oddIds.length === 0} onClick={() => apply("reject", oddIds)}>
          Reject all odd formats{oddIds.length ? ` (${oddIds.length})` : ""}
        </Button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <p className="text-xs text-muted-foreground">Arrows move · A/Enter approve · X/Backspace reject · Z undo · Shift-click selects</p>
      </div>
      {batches.map((batch) => (
        <section key={batch.id} className="mb-6">
          <div className="sticky top-0 z-20 mb-2 flex items-center justify-between gap-3 bg-background/90 py-2 backdrop-blur-md">
            <h2 className="text-xs tracking-widest text-muted-foreground uppercase">{batch.title}</h2>
            {status === "pending" ? (
              <Button type="button" size="sm" variant="outline" onClick={() => apply("approve", batch.items.map((item) => item.id))}>
                Approve remaining
              </Button>
            ) : null}
          </div>
          <div
            ref={batch.id === batches[0]?.id ? grid : undefined}
            className={mode === "compact"
              ? "grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10"
              : "grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3"}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {batch.items.map((candidate) => {
                const index = flatIndex;
                flatIndex += 1;
                const on = index === focus;
                const odd = isOddAspect(candidate.width, candidate.height);
                const ratio = thumbRatio(candidate);
                return (
                  <motion.article
                    layout
                    key={candidate.id}
                    data-inbox-focus={on}
                    data-on={on}
                    className="group relative"
                    initial={false}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={reduce ? { duration: 0 } : { layout: spring, opacity: { duration: 0.16 } }}
                    onClick={(event) => selectAt(index, event)}
                  >
                    <div className="relative overflow-hidden rounded-lg bg-muted ring-1 ring-transparent data-[on=true]:ring-foreground" data-on={on || selectedIds.has(candidate.id)}>
                      <div className="relative w-full" style={{ aspectRatio: ratio }}>
                        <div className="absolute inset-0">
                          <Creative ad={asPreview(candidate)} serveMedia={serveMedia} fit="cover" />
                        </div>
                        {odd ? (
                          <span className="absolute top-1 left-1 rounded-full bg-foreground/85 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-background uppercase">
                            Odd format
                          </span>
                        ) : null}
                        {status === "pending" ? (
                          <button
                            type="button"
                            aria-label={`Reject ${candidate.company}`}
                            className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-foreground/80 text-xs text-background opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100"
                            onClick={(event) => {
                              event.stopPropagation();
                              apply("reject", [candidate.id]);
                            }}
                          >
                            ×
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
            </AnimatePresence>
          </div>
        </section>
      ))}
    </div>
  );
}
