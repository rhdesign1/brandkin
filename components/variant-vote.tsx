"use client";

import { useState } from "react";
import { ThumbsDownIcon, ThumbsUpIcon } from "@hugeicons/core-free-icons";
import { Hi } from "@/components/hugeicon";
import { logSignal } from "@/lib/generate/signals";

export function VariantVote({
  generationId,
  variantId,
  className = "",
}: {
  generationId?: string;
  variantId?: string;
  className?: string;
}) {
  const [vote, setVote] = useState<"liked" | "disliked" | null>(null);
  function choose(kind: "liked" | "disliked") {
    const next = vote === kind ? null : kind;
    setVote(next);
    if (next) logSignal({ generationId, variantId, kind: next });
  }
  return (
    <span className={`inline-flex gap-1 ${className}`} onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
      <button
        type="button"
        aria-label="Like this variant"
        aria-pressed={vote === "liked"}
        className="grid size-6 place-items-center rounded-full bg-white/85 text-neutral-800 shadow-sm aria-pressed:bg-neutral-950 aria-pressed:text-white"
        onClick={() => choose("liked")}
      >
        <Hi icon={ThumbsUpIcon} size={12} className="size-3" />
      </button>
      <button
        type="button"
        aria-label="Dislike this variant"
        aria-pressed={vote === "disliked"}
        className="grid size-6 place-items-center rounded-full bg-white/85 text-neutral-800 shadow-sm aria-pressed:bg-neutral-950 aria-pressed:text-white"
        onClick={() => choose("disliked")}
      >
        <Hi icon={ThumbsDownIcon} size={12} className="size-3" />
      </button>
    </span>
  );
}
