"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, FormField, IconButton, InlineAlert, LinkButton, TextInput } from "@wideset/react";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { BrandMark } from "@/components/brand-mark";
import { Sheet } from "@/components/brand/sheet";
import type { BrandKit, Competitor } from "@/lib/generate/types";

const AddIcon = hi(Add01Icon);
const RemoveIcon = hi(Cancel01Icon);

type Update = (update: (kit: BrandKit) => BrandKit) => void;

async function ask(body: Record<string, unknown>): Promise<{ competitor?: Competitor; competitors?: Competitor[] }> {
  const response = await fetch("/api/generate/competitors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as { competitor?: Competitor; competitors?: Competitor[]; error?: string };
  if (!response.ok) throw new Error(payload.error || "That didn't work. Try again.");
  return payload;
}

/** Who the brand is up against. The Radar follows the ones listed here. */
export function CompetitorsTab({ kit, onUpdate }: { kit: BrandKit; onUpdate: Update }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState<"add" | "find" | null>(null);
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

  async function run(kind: "add" | "find", work: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    setNote(null);
    try {
      await work();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const add = () => run("add", async () => {
    const { competitor } = await ask({ add: typed.trim() });
    if (!competitor) throw new Error("That company could not be added. Try its website.");
    const same = (item: Competitor) => item.name.toLowerCase() === competitor.name.toLowerCase();
    change((items) => (items.some(same) ? items.map((item) => (same(item) ? { ...item, state: "confirmed" } : item)) : [competitor, ...items].slice(0, 24)));
    setTyped("");
  });

  const find = () => run("find", async () => {
    const { competitors } = await ask({ kit: { ...kit, logo: undefined, visual: undefined } });
    const known = new Set(list.map((item) => item.name.toLowerCase()));
    const fresh = (competitors ?? []).filter((item) => !known.has(item.name.toLowerCase())).map((item) => ({ ...item, state: "suggested" as const }));
    if (fresh.length) change((items) => [...items, ...fresh].slice(0, 24));
    else setNote("No new names this time. Add the ones you know above.");
  });

  return (
    <div className="grid gap-ws-12">
      <form className="flex items-end gap-ws-5" onSubmit={(event) => { event.preventDefault(); if (typed.trim()) void add(); }}>
        <FormField label="Add a competitor" htmlFor="competitor" className="min-w-0 flex-1">
          <TextInput id="competitor" placeholder="Name or website" value={typed} onChange={(event) => { setTyped(event.target.value); setError(null); }} />
        </FormField>
        <Button type="submit" preset="border" variant="secondary" disabled={!typed.trim() || busy !== null}>{busy === "add" ? "Adding…" : "Add"}</Button>
      </form>
      {error ? <InlineAlert status="error" persistent message={error} /> : null}
      {confirmed.length ? (
        <section>
          <div className="mb-ws-5 flex items-baseline justify-between gap-ws-9">
            <h2 className="typography-title-sm">Your competitors</h2>
            <LinkButton asChild size="sm" variant="secondary"><Link href="/radar">See their ads in Radar</Link></LinkButton>
          </div>
          <Sheet>
            <ul>
              {confirmed.map((item) => (
                <CompetitorRow key={item.name} item={item}>
                  <IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${item.name}`} size="sm" preset="ghost" variant="secondary" onClick={() => mark(item.name, "rejected")} />
                </CompetitorRow>
              ))}
            </ul>
          </Sheet>
        </section>
      ) : <p className="typography-body-md text-ws-static-subtle">None yet. Add the companies your buyers compare you with, or let Adkin suggest some.</p>}
      {suggested.length ? (
        <section>
          <h2 className="typography-title-sm mb-ws-5">Suggested</h2>
          <Sheet>
            <ul>
              {suggested.map((item) => (
                <CompetitorRow key={item.name} item={item}>
                  <Button type="button" preset="ghost" variant="secondary" size="sm" aria-label={`Add ${item.name}`} onClick={() => mark(item.name, "confirmed")}>
                    <Button.Icon icon={AddIcon} />
                    Add
                  </Button>
                  <IconButton type="button" icon={RemoveIcon} aria-label={`Dismiss ${item.name}`} size="sm" preset="ghost" variant="secondary" onClick={() => mark(item.name, "rejected")} />
                </CompetitorRow>
              ))}
            </ul>
          </Sheet>
        </section>
      ) : (
        <Button type="button" preset="ghost" variant="secondary" size="sm" className="justify-self-start" disabled={busy !== null} onClick={() => void find()}>{busy === "find" ? "Looking for competitors…" : "Suggest competitors"}</Button>
      )}
      {note ? <p role="status" className="typography-body-sm text-ws-static-subtle">{note}</p> : null}
    </div>
  );
}

function CompetitorRow({ item, children }: { item: Competitor; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-ws-9 border-t border-ws-static-subtle px-ws-9 py-ws-7 first:border-t-0">
      <BrandMark company={item.domain || item.name} size="tile" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-ws-5">
          <span className="typography-label-md truncate">{item.name}</span>
          {item.domain ? <span className="typography-body-sm truncate text-ws-static-subtle">{item.domain}</span> : null}
        </p>
        {item.reason ? <p className="typography-body-sm line-clamp-2 text-ws-static-subtle">{item.reason}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-ws-3">{children}</div>
    </li>
  );
}
