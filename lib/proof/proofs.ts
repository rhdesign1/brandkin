import { figureIn } from "@/lib/generate/numbers";
import { siteOf } from "@/lib/render/design";
import type { BrandKit } from "@/lib/generate/types";

/**
 * What a brand can prove. The lines themselves live in the brand kit, where the person edits them; `brand_proofs` keeps which
 * of them they stand behind and where each comes from. A line changed later no longer matches and has to be confirmed again.
 */

export const PROOF_KINDS = ["number", "quote", "customer", "award", "claim"] as const;
export type ProofKind = (typeof PROOF_KINDS)[number];

export type BrandProof = {
  id: string;
  kind: ProofKind;
  text: string;
  /** The number it is about, as written. */
  value: string;
  person: string;
  role: string;
  company: string;
  sourceUrl: string;
  sourceNote: string;
  verified: boolean;
};

export const proofKey = (kind: string, text: string) => `${kind}:${text.toLowerCase().replace(/[“”"'‘’„]/g, "").replace(/\s+/g, " ").trim()}`;

function shortHash(text: string): string {
  let state = 2166136261;
  for (let i = 0; i < text.length; i += 1) state = Math.imul(state ^ text.charCodeAt(i), 16777619) >>> 0;
  return state.toString(36);
}

/**
 * The kit's own lines as proofs. Every line listed in the brand counts (Robin, 25 Dec 2026: no confirming line by line;
 * a wrong one is changed or taken out in the brand's editor).
 */
export function kitProofs(kit: BrandKit | null): BrandProof[] {
  if (!kit) return [];
  const site = siteOf(kit);
  const make = (kind: ProofKind, text: string, rest: Partial<BrandProof> = {}): BrandProof => ({
    id: `kit-${shortHash(proofKey(kind, text))}`, kind, text, value: "", person: "", role: "", company: "", sourceUrl: site ? `https://${site}` : "", sourceNote: "", verified: true, ...rest,
  });
  const lines = [...kit.proof, ...kit.claims].map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).map((line) => {
    const value = figureIn(line);
    return value ? make("number", line, { value }) : make("claim", line);
  });
  const quotes = (kit.quotes ?? []).map((quote) => make("quote", quote.text, { person: quote.name, role: quote.role, company: quote.company }));
  const customers = kit.business.customers.map((name) => make("customer", name, { company: name }));
  const seen = new Set<string>();
  return [...lines, ...quotes, ...customers].filter((proof) => {
    const key = proofKey(proof.kind, proof.text);
    return seen.has(key) ? false : seen.add(key);
  });
}

/** The kit's lines with what the person noted about them: where a number comes from. A kept row never takes a line out. */
export function mergeProofs(kit: BrandKit | null, kept: BrandProof[] | null): BrandProof[] {
  const own = kitProofs(kit);
  if (!kept) return own;
  const known = new Map(kept.map((proof) => [proofKey(proof.kind, proof.text), proof]));
  const merged = own.map((proof) => {
    const found = known.get(proofKey(proof.kind, proof.text));
    known.delete(proofKey(proof.kind, proof.text));
    return found ? { ...proof, id: found.id, sourceUrl: found.sourceUrl || proof.sourceUrl, sourceNote: found.sourceNote } : proof;
  });
  // Awards have no place in the kit; the rest without one is a line that was edited or removed.
  return [...merged, ...[...known.values()].filter((proof) => proof.kind === "award")];
}

/** Where a number comes from, as an ad prints it. */
export function sourceOfProof(proof: Pick<BrandProof, "sourceNote" | "sourceUrl">): string {
  return proof.sourceNote || proof.sourceUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
}
