"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Creative } from "@/components/creative";
import { Badge, Button } from "@/components/primitives";
import type { Candidate, CandidateStatus } from "@/lib/candidates";
import { cardHeadline } from "@/lib/feed";
import { archetypeLabel, valueLabel } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";
import { normalizeAd } from "@/lib/validate";

function asPreview(candidate: Candidate): Ad {
  return normalizeAd({
    id: candidate.id,
    company: candidate.company || "Unknown",
    platform: candidate.platform,
    format: candidate.format || "single image",
    mediaType: candidate.media_type,
    storageKey: candidate.storage_key,
    mediaAvailable: Boolean(candidate.storage_key),
    hook: candidate.hook,
    source: "ad-scout",
    sourceOrigin: candidate.platform === "Meta" ? "meta_ad_library" : "linkedin_ad_library",
    dateAdded: "2026-12-04",
  });
}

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
  const [focus, setFocus] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const items = candidates;
  const focused = items[Math.min(focus, Math.max(items.length - 1, 0))];

  useEffect(() => {
    setFocus(0);
    setSelected([]);
  }, [status, items.length]);

  const selectedIds = useMemo(() => new Set(selected), [selected]);

  async function review(action: "approve" | "reject", ids: string[]) {
    if (!ids.length || status !== "pending") return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, action, note: note.trim() || null }),
    });
    const payload = (await response.json()) as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(payload.error || "Could not update.");
      return;
    }
    setSelected([]);
    router.refresh();
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      if (event.key === "j" || event.key === "ArrowDown") {
        event.preventDefault();
        setFocus((value) => Math.min(items.length - 1, value + 1));
      } else if (event.key === "k" || event.key === "ArrowUp") {
        event.preventDefault();
        setFocus((value) => Math.max(0, value - 1));
      } else if (event.key.toLowerCase() === "x" && focused) {
        event.preventDefault();
        setSelected((current) => current.includes(focused.id) ? current.filter((id) => id !== focused.id) : [...current, focused.id]);
      } else if (event.key.toLowerCase() === "a") {
        event.preventDefault();
        void review("approve", selected.length ? selected : focused ? [focused.id] : []);
      } else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        void review("reject", selected.length ? selected : focused ? [focused.id] : []);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!items.length) {
    return <p className="py-16 text-sm text-muted-foreground">Nothing in this queue.</p>;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Optional note"
          aria-label="Review note"
          className="h-8 min-w-48 flex-1 rounded-lg border border-input bg-card px-2 text-sm"
        />
        <Button type="button" size="sm" disabled={busy || status !== "pending"} onClick={() => void review("approve", selected.length ? selected : focused ? [focused.id] : [])}>
          Approve{selected.length ? ` ${selected.length}` : ""}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={busy || status !== "pending"} onClick={() => void review("reject", selected.length ? selected : focused ? [focused.id] : [])}>
          Reject
        </Button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <p className="text-xs text-muted-foreground">A approve · R reject · X select · J/K move</p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
        {items.map((candidate, index) => {
          const preview = asPreview(candidate);
          const on = index === focus;
          return (
            <article
              key={candidate.id}
              data-on={on}
              className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 data-[on=true]:ring-foreground"
              onClick={() => setFocus(index)}
            >
              <Creative ad={preview} serveMedia={serveMedia} />
              <div className="flex flex-col gap-2 px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium tracking-tight">{candidate.company}</p>
                    <p className="line-clamp-3 text-sm leading-snug">{cardHeadline(candidate.hook, candidate.format)}</p>
                  </div>
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selectedIds.has(candidate.id)}
                    aria-label={`Select ${candidate.company}`}
                    onChange={() => setSelected((current) => current.includes(candidate.id) ? current.filter((id) => id !== candidate.id) : [...current, candidate.id])}
                    onClick={(event) => event.stopPropagation()}
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  <Badge variant="secondary">{archetypeLabel(candidate.archetype_no)}</Badge>
                  {candidate.hook_type ? <Badge variant="secondary">{valueLabel("hook_type", candidate.hook_type)}</Badge> : null}
                  {candidate.quality_score ? <Badge variant="outline">{candidate.quality_score}/5</Badge> : null}
                </div>
                {candidate.why_good ? <p className="text-xs text-muted-foreground">{candidate.why_good}</p> : null}
                <a className="text-xs underline" href={candidate.source_url} target="_blank" rel="noreferrer">Source</a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
