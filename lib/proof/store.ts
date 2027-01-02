import { supabaseConfigured } from "@/lib/auth";
import type { BrandKit } from "@/lib/generate/types";
import { mergeProofs, PROOF_KINDS, proofKey, type BrandProof, type ProofKind } from "@/lib/proof/proofs";
import { supabaseRest } from "@/lib/supabase-rest";

type Row = { id: string; kind: ProofKind; text: string; value: string | null; person: string | null; role: string | null; company: string | null; source_url: string | null; source_note: string | null; verified: boolean };

const asProof = (row: Row): BrandProof => ({ id: row.id, kind: row.kind, text: row.text, value: row.value ?? "", person: row.person ?? "", role: row.role ?? "", company: row.company ?? "", sourceUrl: row.source_url ?? "", sourceNote: row.source_note ?? "", verified: row.verified });

/** What the person confirmed. Null while the table is not there. */
export async function listProofs(userId: string): Promise<BrandProof[] | null> {
  if (!supabaseConfigured() || !userId || userId === "local") return null;
  try {
    const { data } = await supabaseRest<Row[]>(`brand_proofs?user_id=eq.${encodeURIComponent(userId)}&select=id,kind,text,value,person,role,company,source_url,source_note,verified&order=created_at&limit=200`);
    return data.map(asProof);
  } catch {
    return null;
  }
}

export async function proofsFor(userId: string, kit: BrandKit | null): Promise<BrandProof[]> {
  return mergeProofs(kit, await listProofs(userId));
}

const clip = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function readProof(value: unknown): Omit<BrandProof, "id"> | null {
  const raw = (value ?? {}) as Record<string, unknown>;
  const kind = PROOF_KINDS.find((item) => item === raw.kind);
  const text = clip(raw.text, 600);
  const url = clip(raw.sourceUrl, 500);
  if (!kind || !text) return null;
  return { kind, text, value: clip(raw.value, 40), person: clip(raw.person, 80), role: clip(raw.role, 80), company: clip(raw.company, 80), sourceUrl: /^https?:\/\/[^\s]+$/.test(url) ? url : "", sourceNote: clip(raw.sourceNote, 120), verified: raw.verified === true };
}

/** Keeps what the person says about these lines. A line already kept takes the new answer. */
export async function saveProofs(userId: string, proofs: Omit<BrandProof, "id">[]): Promise<void> {
  if (!proofs.length) return;
  const rows = [...new Map(proofs.map((proof) => [proofKey(proof.kind, proof.text), proof])).values()].map((proof) => ({
    user_id: userId, kind: proof.kind, text: proof.text, text_key: proofKey(proof.kind, proof.text).slice(0, 640), value: proof.value || null, person: proof.person || null, role: proof.role || null, company: proof.company || null,
    source_url: proof.sourceUrl || null, source_note: proof.sourceNote || null, verified: proof.verified,
  }));
  await supabaseRest("brand_proofs?on_conflict=user_id,text_key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
}
