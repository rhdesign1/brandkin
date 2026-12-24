"use client";

import { useId, useState } from "react";
import { Button, FormField, Popup, TextInput } from "@wideset/react";
import { sourceOfProof, type BrandProof } from "@/lib/proof/proofs";

type Change = (proof: BrandProof, patch: Partial<Pick<BrandProof, "verified" | "sourceNote" | "sourceUrl">>) => void;

/** The brand's numbers or quotes. Each one read from the site waits until the person says it is right. */
export function ProofLines({ proofs, ready, onChange }: { proofs: BrandProof[]; /** Answers can be kept. */ ready: boolean; onChange: Change }) {
  return (
    <ul className="grid gap-ws-7">
      {proofs.map((proof) => {
        const quote = proof.kind === "quote";
        const by = [proof.person, proof.role, proof.company].filter(Boolean).join(", ");
        const source = sourceOfProof(proof);
        const state = !ready ? "" : proof.verified ? (quote ? "Confirmed" : `Confirmed${source ? `, source: ${source}` : ""}`) : "Not confirmed. Ads leave it out.";
        return (
          <li key={proof.id} className="flex items-start gap-ws-7">
            <span className="min-w-0 flex-1">
              {quote ? `“${proof.text}”` : proof.text}
              {by || state ? <span className="block font-normal text-ws-muted" aria-live="polite">{[by, state].filter(Boolean).join(" · ")}</span> : null}
            </span>
            {ready ? (proof.verified
              ? <ProofPopup proof={proof} onChange={onChange} />
              : <Button type="button" size="xs" preset="border" variant="secondary" aria-label={`Confirm: ${proof.text}`} onClick={() => onChange(proof, { verified: true })}>Confirm</Button>) : null}
          </li>
        );
      })}
    </ul>
  );
}

const asUrl = (text: string) => (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(text) ? (/^https?:/i.test(text) ? text : `https://${text}`) : null);

/** Where a confirmed line comes from, as an ad prints it, and the way back. */
function ProofPopup({ proof, onChange }: { proof: BrandProof; onChange: Change }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const quote = proof.kind === "quote";
  return (
    <Popup open={open} onOpenChange={(next) => { setOpen(next); if (next) setSource(sourceOfProof(proof)); }}>
      <Popup.Trigger asChild><Button type="button" size="xs" preset="ghost" variant="secondary" aria-label={`Change: ${proof.text}`}>Change</Button></Popup.Trigger>
      <Popup.Container align="end" aria-label="Change this proof" className="w-[20rem] max-w-[calc(100vw-2rem)] p-ws-9">
        <form className="grid gap-ws-9" onSubmit={(event) => {
          event.preventDefault();
          const value = source.trim();
          const url = asUrl(value);
          onChange(proof, url ? { sourceUrl: url, sourceNote: "" } : { sourceNote: value });
          setOpen(false);
        }}>
          <FormField label="Source" htmlFor={id} helperText={quote ? "Where the customer said it. Only you see this." : "Printed under the number."}>
            <TextInput id={id} autoComplete="off" placeholder="Customer survey, May 2026" value={source} onChange={(event) => setSource(event.target.value)} />
          </FormField>
          <div className="flex gap-ws-5">
            <Button type="button" size="sm" preset="border" variant="secondary" className="px-ws-7" onClick={() => { onChange(proof, { verified: false }); setOpen(false); }}>Not right</Button>
            <Button type="submit" size="sm" className="ml-auto px-ws-7">Save</Button>
          </div>
        </form>
      </Popup.Container>
    </Popup>
  );
}
