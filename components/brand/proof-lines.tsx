"use client";

import { useId, useState } from "react";
import { Button, FormField, Popup, TextInput } from "@wideset/react";
import { sourceOfProof, type BrandProof } from "@/lib/proof/proofs";

type Change = (proof: BrandProof, patch: Partial<Pick<BrandProof, "sourceNote" | "sourceUrl">>) => void;

/**
 * The brand's numbers or quotes. Every line here is one ads may use; a wrong one is changed or taken out with Edit.
 * Where a line comes from can be noted on the line itself, shown when it is pointed at.
 */
export function ProofLines({ proofs, ready, onChange }: { proofs: BrandProof[]; /** Sources can be kept. */ ready: boolean; onChange: Change }) {
  return (
    <ul className="grid gap-ws-7">
      {proofs.map((proof) => {
        const quote = proof.kind === "quote";
        const by = [proof.person, proof.role, proof.company].filter(Boolean).join(", ");
        // The site is where every line was read; only a source the person named is worth a line of its own.
        const under = quote ? by : proof.sourceNote ? `Source: ${proof.sourceNote}` : "";
        return (
          <li key={proof.id} className="proof-line flex items-start gap-ws-7">
            <span className="min-w-0 flex-1">
              {quote ? `“${proof.text}”` : proof.text}
              {under ? <span className="block font-normal text-ws-muted">{under}</span> : null}
            </span>
            {ready ? <ProofPopup proof={proof} onChange={onChange} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

const asUrl = (text: string) => (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(text) ? (/^https?:/i.test(text) ? text : `https://${text}`) : null);

/** Where a line comes from, as an ad prints it under a number. */
function ProofPopup({ proof, onChange }: { proof: BrandProof; onChange: Change }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const quote = proof.kind === "quote";
  return (
    <Popup open={open} onOpenChange={(next) => { setOpen(next); if (next) setSource(sourceOfProof(proof)); }}>
      <Popup.Trigger asChild><Button type="button" size="xs" preset="ghost" variant="secondary" className="proof-act" data-open={open || undefined} aria-label={`Source of: ${proof.text}`}>Source</Button></Popup.Trigger>
      <Popup.Container align="end" aria-label="Where this comes from" className="w-[20rem] max-w-[calc(100vw-2rem)] p-ws-9">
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
          <Button type="submit" size="sm" className="ml-auto px-ws-7">Save</Button>
        </form>
      </Popup.Container>
    </Popup>
  );
}
