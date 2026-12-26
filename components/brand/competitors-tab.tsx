"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, IconButton, InlineAlert, Table } from "@wideset/react";
import { Cancel01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { AddPopup } from "@/components/brand/add-popup";
import { BrandCard, Hint, SoftTable } from "@/components/brand/parts";
import { BrandMark } from "@/components/brand-mark";
import { hi } from "@/components/hugeicon";
import type { BrandKit, Competitor } from "@/lib/generate/types";

const RemoveIcon = hi(Delete02Icon);
const DismissIcon = hi(Cancel01Icon);

async function ask(body: Record<string, unknown>): Promise<{ competitor?: Competitor; competitors?: Competitor[] }> {
  const response = await fetch("/api/generate/competitors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as { competitor?: Competitor; competitors?: Competitor[]; error?: string };
  if (!response.ok) throw new Error(payload.error || "That didn't work. Try again.");
  return payload;
}

/** Who the brand is up against. Radar follows the ones in the first section; the suggested ones wait in a section of their own. */
export function CompetitorsTab({ kit, onUpdate }: { kit: BrandKit; onUpdate: (update: (kit: BrandKit) => BrandKit) => void }) {
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const list = kit.business.competitors;
  const confirmed = list.filter((item) => item.state === "confirmed");
  const suggested = list.filter((item) => item.state === "suggested");

  function change(next: (competitors: Competitor[]) => Competitor[]) {
    onUpdate((current) => ({ ...current, business: { ...current.business, competitors: next(current.business.competitors) } }));
  }

  function mark(name: string, state: Competitor["state"]) {
    change((items) => items.map((item) => (item.name === name ? { ...item, state } : item)));
  }

  async function add(value: string) {
    const { competitor } = await ask({ add: value });
    if (!competitor) throw new Error("That company could not be added. Try its website.");
    const same = (item: Competitor) => item.name.toLowerCase() === competitor.name.toLowerCase();
    change((items) => (items.some(same) ? items.map((item) => (same(item) ? { ...item, state: "confirmed" } : item)) : [competitor, ...items].slice(0, 24)));
  }

  async function find() {
    setFinding(true);
    setError(null);
    setNote(null);
    try {
      const { competitors } = await ask({ kit: { ...kit, logo: undefined, visual: undefined } });
      const known = new Set(list.map((item) => item.name.toLowerCase()));
      const fresh = (competitors ?? []).filter((item) => !known.has(item.name.toLowerCase())).map((item) => ({ ...item, state: "suggested" as const }));
      if (fresh.length) change((items) => [...items, ...fresh].slice(0, 24));
      else setNote("No new names this time. Add the ones you know above.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That didn't work. Try again.");
    } finally {
      setFinding(false);
    }
  }

  const row = (item: Competitor, actions: React.ReactNode) => (
    <Table.Row key={item.name}>
      <Table.Cell><span className="flex min-w-0 items-center gap-ws-5"><BrandMark company={item.domain || item.name} /><span className="truncate" title={item.name}>{item.name}</span></span></Table.Cell>
      <Table.Cell className="soft-site">{item.domain ? <a href={`https://${item.domain}`} target="_blank" rel="noreferrer" className="block truncate hover:underline">{item.domain}</a> : null}</Table.Cell>
      <Table.Cell>
        <div className="soft-line max-sm:flex-wrap">
          <span className="min-w-[72px] flex-1">{item.reason || <Hint>Added by you.</Hint>}</span>
          <span className="flex items-center gap-ws-5">{actions}</span>
        </div>
      </Table.Cell>
    </Table.Row>
  );

  const head = (
    <Table.Head>
      <Table.Row>
        <Table.Header className="soft-key">Name</Table.Header>
        <Table.Header className="soft-site">Website</Table.Header>
        <Table.Header>Why they matter</Table.Header>
      </Table.Row>
    </Table.Head>
  );

  return (
    <div>
      <BrandCard
        shown
        title="Your competitors"
        detail={<><Link href="/radar" className="hover:text-ws-ink hover:underline">Radar</Link> follows their ads for you.</>}
        action={<AddPopup id="competitor" button="Add competitor" label="Company" placeholder="Name or website" onAdd={add} />}
      >
        {error ? <InlineAlert className="mb-ws-7" status="error" persistent message={error} /> : null}
        <SoftTable label="Your competitors">
          {head}
          <Table.Body>
            {confirmed.length ? confirmed.map((item) => row(item, (
              <span className="soft-actions"><IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${item.name}`} size="sm" preset="ghost" variant="secondary" onClick={() => mark(item.name, "rejected")} /></span>
            ))) : (
              <Table.Row><Table.Cell colSpan={3}><Hint>None yet. Add the companies your buyers compare you with.</Hint></Table.Cell></Table.Row>
            )}
          </Table.Body>
        </SoftTable>
      </BrandCard>
      {/* A section of its own (Robin, 25 Dec 2026): what Adkin found waits here until it is added or dismissed. */}
      <BrandCard
        shown
        title="Suggested"
        detail={<span role="status">{note ?? (suggested.length ? "Found on the web, not followed yet." : "Adkin can look for companies like yours.")}</span>}
        action={suggested.length ? undefined : <Button type="button" size="sm" preset="border" variant="secondary" disabled={finding} onClick={() => void find()}>{finding ? "Looking for competitors…" : "Find competitors"}</Button>}
      >
        {suggested.length ? (
          <SoftTable label="Suggested competitors">
            {head}
            <Table.Body>
              {suggested.map((item) => row(item, (
                <>
                  <span className="soft-actions"><IconButton type="button" icon={DismissIcon} aria-label={`Dismiss ${item.name}`} size="sm" preset="ghost" variant="secondary" onClick={() => mark(item.name, "rejected")} /></span>
                  <Button type="button" size="sm" preset="border" variant="secondary" aria-label={`Add ${item.name}`} onClick={() => mark(item.name, "confirmed")}>Add</Button>
                </>
              )))}
            </Table.Body>
          </SoftTable>
        ) : null}
      </BrandCard>
    </div>
  );
}
