"use client";

import { useState, type ChangeEvent } from "react";
import { Button, FileItem, InlineAlert, Tag } from "@wideset/react";
import { Upload04Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { ManualSummary, sizeLabel, uploadOne } from "@/components/onboarding-business";
import { Empty, Fact, Row, Sheet } from "@/components/brand/sheet";
import type { BrandPanel } from "@/lib/brand-strength";
import { quoteByline, type BrandAsset, type BrandKit, type ManualReading } from "@/lib/generate/types";

const UploadIcon = hi(Upload04Icon);

/** What the brand says and how: the words every ad starts from. */
export function VoiceTab({ kit, onEdit, onUpdate }: { kit: BrandKit; onEdit: (panel: BrandPanel) => void; onUpdate: (update: (kit: BrandKit) => BrandKit) => void }) {
  const { business } = kit;
  const quotes = kit.quotes ?? [];
  const proof = [...kit.proof, ...kit.claims].filter((line) => line.trim());
  const rules = business.notes.split("\n").filter((line) => line.trim());
  return (
    <Sheet>
      <Row>
        <Fact label="Positioning" onEdit={() => onEdit("positioning")}>
          {business.positioning ? <p className="typography-title-md text-pretty">{business.positioning}</p> : <Empty>{kit.tagline ? `Your site says "${kit.tagline}". Say how you differ from the alternatives.` : "Say how you differ from the alternatives."}</Empty>}
        </Fact>
      </Row>
      <Row>
        <Fact label="What only you do" onEdit={() => onEdit("positioning")}>
          {business.edge ? <p className="typography-body-md">{business.edge}</p> : <Empty>The one thing a rival can&apos;t copy into their ad.</Empty>}
        </Fact>
        <Fact label="The problem you solve" onEdit={() => onEdit("positioning")}>
          {business.problem ? <p className="typography-body-md">{business.problem}</p> : <Empty>What was wrong before customers found you.</Empty>}
        </Fact>
      </Row>
      <Row>
        <Fact label="Tone of voice" onEdit={() => onEdit("voice")}>
          {kit.voice ? <p className="typography-body-md">{kit.voice}</p> : <Empty>Describe how you write, so copy sounds like you.</Empty>}
        </Fact>
        <Fact label="Proof" onEdit={() => onEdit("proof")}>
          {proof.length ? (
            <ul className="grid gap-ws-5 typography-body-md">{proof.map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}</ul>
          ) : <Empty>Add numbers and results. Ads use no others.</Empty>}
        </Fact>
      </Row>
      <Row>
        <Fact label="Customer quotes" onEdit={() => onEdit("quotes")}>
          {quotes.length ? (
            <ul className="grid gap-ws-9 sm:grid-cols-2">
              {quotes.map((quote, index) => (
                <li key={`${quote.text}-${index}`}>
                  <p className="typography-body-md line-clamp-4">{`“${quote.text}”`}</p>
                  <p className="typography-body-sm mt-ws-3 text-ws-static-subtle">{quoteByline(quote)}</p>
                </li>
              ))}
            </ul>
          ) : <Empty>Add a real quote and quote ads print it word for word.</Empty>}
        </Fact>
      </Row>
      <Row>
        <Fact label="Customers you can name" onEdit={() => onEdit("customers")}>
          {business.customers.length ? (
            <div className="flex flex-wrap gap-ws-4">{business.customers.map((name) => <Tag key={name} size="sm">{name}</Tag>)}</div>
          ) : <Empty>Names an ad may show as social proof.</Empty>}
        </Fact>
        <Fact label="Rules and legal lines" onEdit={() => onEdit("rules")}>
          {rules.length ? (
            <ul className="grid gap-ws-5 typography-body-md">{rules.slice(0, 5).map((line, index) => <li key={`${line}-${index}`}>{line}</li>)}{rules.length > 5 ? <li className="text-ws-static-subtle">{`${rules.length - 5} more`}</li> : null}</ul>
          ) : <Empty>Lines you must include, and words you never use.</Empty>}
        </Fact>
      </Row>
      <Row>
        <Fact label="Brand guidelines">
          <Guidelines kit={kit} onUpdate={onUpdate} />
        </Fact>
      </Row>
    </Sheet>
  );
}

/** The brand manual PDF: uploaded once, read once, its voice and rules go into every ad. */
function Guidelines({ kit, onUpdate }: { kit: BrandKit; onUpdate: (update: (kit: BrandKit) => BrandKit) => void }) {
  const [state, setState] = useState<"idle" | "uploading" | "reading">("idle");
  const [error, setError] = useState<string | null>(null);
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

  return (
    <div className="grid gap-ws-7">
      {file ? (
        <FileItem onRemove={remove}>
          <FileItem.Thumbnail name={file.name} mimeType={file.mime} />
          <FileItem.Title>{file.name}</FileItem.Title>
          <FileItem.Description>{state === "reading" ? "Reading. This can take half a minute." : sizeLabel(file.size)}</FileItem.Description>
        </FileItem>
      ) : <Empty>Upload the PDF. Its tone of voice and don&apos;ts go into every ad.</Empty>}
      {error ? <InlineAlert status="error" persistent message={error} /> : null}
      {manual && file && manual.key === file.key ? <ManualSummary manual={manual} /> : null}
      <div className="flex gap-ws-5">
        <Button type="button" preset="border" variant="secondary" size="sm" disabled={state !== "idle"} onClick={() => (document.getElementById("brand-guidelines") as HTMLInputElement | null)?.click()}>
          <Button.Icon icon={UploadIcon} />
          {state === "uploading" ? "Uploading…" : file ? "Replace PDF" : "Upload PDF"}
        </Button>
        {file && !manual && state === "idle" ? <Button type="button" preset="ghost" variant="secondary" size="sm" onClick={() => void run(() => read(file))}>Read it again</Button> : null}
      </div>
      <input id="brand-guidelines" type="file" accept="application/pdf" className="sr-only" tabIndex={-1} aria-label="Upload brand guidelines" onChange={pick} />
    </div>
  );
}
