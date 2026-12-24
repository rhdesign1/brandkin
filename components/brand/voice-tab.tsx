"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Button, IconButton, InlineAlert } from "@wideset/react";
import { Delete02Icon, Upload01Icon } from "@hugeicons/core-free-icons";
import { BrandCard, EditButton, FactTable, Hint } from "@/components/brand/parts";
import { hi } from "@/components/hugeicon";
import { ProofLines } from "@/components/brand/proof-lines";
import { ManualSummary, sizeLabel, uploadOne } from "@/components/onboarding-business";
import type { BrandPanel } from "@/lib/brand-strength";
import type { BrandAsset, BrandKit, ManualReading } from "@/lib/generate/types";
import { useProofs } from "@/lib/proof/client";

const UploadIcon = hi(Upload01Icon);
const RemoveIcon = hi(Delete02Icon);

type Update = (update: (kit: BrandKit) => BrandKit) => void;

function Lines({ items }: { items: string[] }) {
  return <ul className="grid gap-ws-3">{items.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}</ul>;
}

/** What the brand says and how: the words every ad starts from, and what backs them up. */
export function VoiceTab({ kit, onEdit, onUpdate }: { kit: BrandKit; onEdit: (panel: BrandPanel) => void; onUpdate: Update }) {
  const { business } = kit;
  const { ready, proofs, change, failed } = useProofs(kit);
  const lines = proofs.filter((proof) => proof.kind === "number" || proof.kind === "claim");
  const quotes = proofs.filter((proof) => proof.kind === "quote");
  const rules = business.notes.split("\n").filter((line) => line.trim());
  return (
    <div className="grid gap-ws-9">
      <BrandCard title="Message" detail="How you sound and what sets you apart." action={<EditButton label="Edit message" onClick={() => onEdit("message")} />}>
        <FactTable
          label="Message"
          rows={[
            { label: "Positioning", hint: "Say how you differ from the alternatives.", value: business.positioning.trim() || null },
            { label: "What only you do", hint: "The one thing a rival can't copy into their ad.", value: business.edge.trim() || null },
            { label: "Problem you solve", hint: "What was wrong before customers found you.", value: business.problem.trim() || null },
            { label: "Tone of voice", hint: "Describe how you write, so copy sounds like you.", value: kit.voice.trim() || null },
            { label: "Rules", hint: "Lines you must include, and words you never use.", value: rules.length ? <Lines items={rules} /> : null },
            { label: "Brand guidelines", hint: "", value: <Guidelines kit={kit} onUpdate={onUpdate} /> },
          ]}
        />
      </BrandCard>
      <BrandCard title="Proof" detail="Ads only use numbers, quotes and names from here." action={<EditButton label="Edit proof" onClick={() => onEdit("proof")} />}>
        {failed ? <InlineAlert className="mb-ws-7" status="error" persistent message="That did not save. Check your connection and try again." /> : null}
        <FactTable
          label="Proof"
          rows={[
            { label: "Numbers", hint: "Add numbers and results you can stand behind.", value: lines.length ? <ProofLines proofs={lines} ready={ready} onChange={change} /> : null },
            { label: "Customer quotes", hint: "Quote ads print a real quote word for word.", value: quotes.length ? <ProofLines proofs={quotes} ready={ready} onChange={change} /> : null },
            { label: "Customers", hint: "Names an ad may show as social proof.", value: business.customers.length ? business.customers.join(", ") : null },
          ]}
        />
      </BrandCard>
    </div>
  );
}

/** The brand manual PDF: uploaded once, read once, its voice and rules go into every ad. */
function Guidelines({ kit, onUpdate }: { kit: BrandKit; onUpdate: Update }) {
  const [state, setState] = useState<"idle" | "uploading" | "reading">("idle");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const file = kit.business.assets.find((asset) => asset.kind === "manual");
  const manual = kit.business.manual;

  async function read(asset: BrandAsset) {
    setState("reading");
    const response = await fetch("/api/brand/assets/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: asset.key, name: asset.name }),
    });
    const payload = (await response.json().catch(() => ({}))) as { manual?: ManualReading | null; error?: string };
    if (!payload.manual) throw new Error(`${payload.error || "The guidelines could not be read."} The file is kept.`);
    onUpdate((current) => ({ ...current, business: { ...current.business, manual: payload.manual ?? null } }));
  }

  async function run(work: () => Promise<void>) {
    setError(null);
    try {
      await work();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Try again.");
    } finally {
      setState("idle");
    }
  }

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    void run(async () => {
      setState("uploading");
      const asset = await uploadOne(chosen, "manual");
      onUpdate((current) => ({ ...current, business: { ...current.business, manual: null, assets: [...current.business.assets.filter((item) => item.kind !== "manual"), asset] } }));
      await read(asset);
    });
  }

  function remove() {
    onUpdate((current) => ({ ...current, business: { ...current.business, manual: null, assets: current.business.assets.filter((item) => item.kind !== "manual") } }));
  }

  const busy = state !== "idle";
  return (
    <div>
      <div className="soft-line max-sm:flex-wrap">
        <div className="min-w-0 flex-1 max-sm:basis-full" aria-live="polite">
          {file ? (
            <>
              <span className="block truncate">{file.name}</span>
              <span className="block font-normal text-ws-muted">{state === "reading" ? "Reading. This can take half a minute." : state === "uploading" ? "Uploading…" : sizeLabel(file.size)}</span>
            </>
          ) : <Hint>{state === "uploading" ? "Uploading…" : "Upload the PDF. Its do's and don'ts go into every ad."}</Hint>}
        </div>
        {file && !manual && !busy ? <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => void run(() => read(file))}>Read it again</Button> : null}
        <Button type="button" size="sm" preset="border" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
          <Button.Icon icon={UploadIcon} />
          {file ? "Replace" : "Upload PDF"}
        </Button>
        {file ? <IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${file.name}`} size="sm" preset="ghost" variant="secondary" disabled={busy} onClick={remove} /> : null}
      </div>
      {error ? <p role="alert" className="mt-ws-5 font-normal text-ws-semantic-negative">{error}</p> : null}
      {manual && file && manual.key === file.key ? <ManualSummary manual={manual} /> : null}
      <input ref={input} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} aria-label="Upload brand guidelines" onChange={pick} />
    </div>
  );
}
