"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { BrandKit } from "@/lib/generate/types";
import { mergeProofs, proofKey, type BrandProof } from "@/lib/proof/proofs";

/**
 * The brand's proofs as the person sees them. `ready` is false until they are read, and stays false where nothing can be
 * confirmed yet: then every line of the kit counts, and there is nothing to ask about.
 */
export function useProofs(kit: BrandKit) {
  const [kept, setKept] = useState<BrandProof[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    fetch("/api/brand/proofs").then((response) => (response.ok ? response.json() : null)).then((body: { proofs?: BrandProof[] | null } | null) => {
      if (!gone) setKept(body?.proofs ?? null);
    }).catch(() => undefined);
    return () => { gone = true; };
  }, []);

  const proofs = useMemo(() => mergeProofs(kit, kept), [kit, kept]);

  const change = useCallback(async (proof: BrandProof, patch: Partial<Pick<BrandProof, "verified" | "sourceNote" | "sourceUrl">>) => {
    const next = { ...proof, ...patch };
    const key = proofKey(proof.kind, proof.text);
    const put = (value: BrandProof) => setKept((current) => [...(current ?? []).filter((item) => proofKey(item.kind, item.text) !== key), value]);
    // Shown at once; taken back when it does not save.
    put(next);
    setFailed(false);
    const saved = await fetch("/api/brand/proofs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proof: next }) }).then((response) => response.ok, () => false);
    if (saved) return;
    put(proof);
    setFailed(true);
  }, []);

  return { ready: kept !== null, proofs, change, failed };
}
