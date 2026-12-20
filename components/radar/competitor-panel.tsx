"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Add01Icon, Cancel01Icon, Delete02Icon, Refresh01Icon, SparklesIcon } from "@hugeicons/core-free-icons";
import { Button, FormField, IconButton, ListItem, Sidepanel, StatusBadge, TextInput, Tooltip } from "@wideset/react";
import { BrandMark } from "@/components/brand-mark";
import { hi } from "@/components/hugeicon";
import type { Plan } from "@/lib/plan";
import type { RadarCompetitor, RadarSuggestion } from "@/lib/radar/types";

const CloseIcon = hi(Cancel01Icon);
const AddIcon = hi(Add01Icon);
const RemoveIcon = hi(Delete02Icon);
const RefreshIcon = hi(Refresh01Icon);
const SuggestIcon = hi(SparklesIcon);

type Result = { competitors?: RadarCompetitor[]; suggestions?: RadarSuggestion[]; error?: string; sync?: string };

async function send(url: string, init: RequestInit): Promise<{ ok: boolean; data: Result }> {
  const response = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) } }).catch(() => null);
  if (!response) return { ok: false, data: { error: "No connection. Try again." } };
  const data = (await response.json().catch(() => ({}))) as Result;
  return { ok: response.ok, data };
}

function readAgo(value: string | null): string {
  if (!value) return "";
  const hours = Math.floor((Date.now() - Date.parse(value)) / 3_600_000);
  if (!Number.isFinite(hours)) return "";
  if (hours < 1) return "read just now";
  if (hours < 24) return `read ${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `read ${days} ${days === 1 ? "day" : "days"} ago`;
}

function statusOf(item: RadarCompetitor): string {
  if (item.syncStatus === "syncing") return "Reading ads…";
  if (item.syncStatus === "error") return "Could not read its ads";
  const count = `${item.adCount} ${item.adCount === 1 ? "ad" : "ads"}`;
  const ago = readAgo(item.lastSyncedAt);
  return ago ? `${count}, ${ago}` : count;
}

export function CompetitorPanel({
  open,
  onOpenChange,
  plan,
  limit,
  competitors,
  suggestions,
  hasKit,
  reading,
  onCompetitors,
  onSuggestions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: Plan;
  limit: number;
  competitors: RadarCompetitor[];
  suggestions: RadarSuggestion[];
  hasKit: boolean;
  reading: boolean;
  onCompetitors: (next: RadarCompetitor[]) => void;
  onSuggestions: (next: RadarSuggestion[]) => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const atLimit = competitors.length >= limit;

  async function watch(key: string, body: Record<string, unknown>) {
    setBusy(key);
    setError(null);
    setNote(null);
    const { ok, data } = await send("/api/radar/competitors", { method: "POST", body: JSON.stringify(body) });
    setBusy(null);
    if (!ok) {
      setError(data.error || "Could not add that competitor.");
      return false;
    }
    if (data.competitors) onCompetitors(data.competitors);
    if (data.sync === "unconfigured") setNote("Added. Reading LinkedIn ads is not switched on yet, so its ads come later.");
    else if (data.sync === "error") setNote("Added, but reading its ads did not start. Refresh it in a minute.");
    return true;
  }

  async function remove(item: RadarCompetitor) {
    setBusy(item.id);
    setError(null);
    setNote(null);
    const { ok, data } = await send(`/api/radar/competitors?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
    setBusy(null);
    if (!ok) setError(data.error || "Could not remove it.");
    else if (data.competitors) onCompetitors(data.competitors);
  }

  async function refresh(item: RadarCompetitor) {
    setBusy(item.id);
    setError(null);
    setNote(null);
    const { ok, data } = await send("/api/radar/sync", { method: "POST", body: JSON.stringify({ competitorId: item.id }) });
    setBusy(null);
    if (data.competitors) onCompetitors(data.competitors);
    if (!ok) setError(data.error || "Could not read its ads again.");
  }

  async function suggest() {
    setBusy("suggest");
    setError(null);
    setNote(null);
    const { ok, data } = await send("/api/radar/competitors/suggest", { method: "POST", body: "{}" });
    setBusy(null);
    if (!ok) {
      setError(data.error || "No suggestions came back.");
      return;
    }
    onSuggestions((data.suggestions ?? []).map((item) => ({ name: item.name, domain: item.domain || null, reason: item.reason || "" })));
  }

  async function watchAll() {
    const room = Math.max(0, limit - competitors.length);
    const companies = suggestions.slice(0, room).map((item) => ({ name: item.name, domain: item.domain }));
    if (!companies.length) return;
    setBusy("all");
    setError(null);
    setNote(null);
    const { ok, data } = await send("/api/radar/competitors/import", { method: "POST", body: JSON.stringify({ companies }) });
    setBusy(null);
    if (!ok) setError(data.error || "Could not add them.");
    else if (data.competitors) onCompetitors(data.competitors);
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const query = typed.trim();
    if (!query) return;
    if (await watch("typed", { query })) setTyped("");
  }

  return (
    <Sidepanel open={open} onOpenChange={onOpenChange}>
      <Sidepanel.Panel side="right" size="sm">
        <Sidepanel.Header className="flex-row items-start justify-between gap-ws-7">
          <div className="flex min-w-0 flex-col gap-ws-3">
            <Sidepanel.Title>Your competitors</Sidepanel.Title>
            <Sidepanel.Description>{`You watch ${competitors.length} of ${limit}. Adkin reads their LinkedIn ads every week.`}</Sidepanel.Description>
          </div>
          <Sidepanel.Close asChild>
            <IconButton type="button" icon={CloseIcon} aria-label="Close" size="sm" preset="border" variant="secondary" className="rounded-ws-control-full" />
          </Sidepanel.Close>
        </Sidepanel.Header>
        <Sidepanel.Content className="flex flex-col gap-ws-12">
          {error ? <p role="alert" className="typography-body-sm text-ws-dynamic-danger-default">{error}</p> : null}
          {note ? <p role="status" className="typography-body-sm text-ws-static-subtle">{note}</p> : null}

          {competitors.length ? (
            <section className="flex flex-col gap-ws-4" aria-labelledby="radar-watched">
              <h3 id="radar-watched" className="typography-label-md text-ws-static-strong">Watching</h3>
              <ul className="flex flex-col">
                {competitors.map((item) => (
                  <li key={item.id}>
                    <ListItem shouldDisplayCheckmark={false} className="w-full justify-start gap-ws-5 px-ws-0">
                      <BrandMark company={item.domain || item.name} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="typography-label-md truncate text-ws-static-strong">{item.name}</span>
                        <span className="typography-body-sm truncate text-ws-static-subtle" title={item.syncError ?? undefined}>{statusOf(item)}</span>
                      </div>
                      <ListItem.Suffix className="ml-auto flex items-center gap-ws-3">
                        {reading ? (
                          <Tip label="Read its ads again">
                            <IconButton type="button" icon={RefreshIcon} aria-label={`Read ${item.name}'s ads again`} size="sm" preset="ghost" variant="secondary" disabled={busy !== null || item.syncStatus === "syncing"} onClick={() => void refresh(item)} />
                          </Tip>
                        ) : null}
                        <Tip label="Stop watching">
                          <IconButton type="button" icon={RemoveIcon} aria-label={`Stop watching ${item.name}`} size="sm" preset="ghost" variant="secondary" disabled={busy !== null} onClick={() => void remove(item)} />
                        </Tip>
                      </ListItem.Suffix>
                    </ListItem>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <form onSubmit={add} className="flex flex-col gap-ws-5">
            <FormField label="Add a competitor" htmlFor="radar-add" helperText="A company name, its website or its LinkedIn page.">
              <TextInput id="radar-add" value={typed} placeholder="e.g. linkedin.com/company/acme" onChange={(event) => setTyped(event.target.value)} disabled={atLimit} />
            </FormField>
            <Button type="submit" size="md" preset="border" variant="secondary" className="self-start" disabled={atLimit || !typed.trim() || busy !== null}>
              <Button.Icon icon={AddIcon} />
              {busy === "typed" ? "Adding…" : "Add"}
            </Button>
          </form>

          {atLimit ? (
            <div className="flex flex-col gap-ws-3 rounded-ws-control-lg bg-ws-static-background p-ws-9">
              <p className="typography-label-md text-ws-static-strong">{`You watch ${limit}, the most on your plan`}</p>
              <p className="typography-body-sm text-ws-static-base">
                {plan === "trial" ? "Remove one to watch another, or move to Pro to watch up to 10." : "Remove one to watch another."}
              </p>
              {plan === "trial" ? (
                <Button asChild size="sm" preset="filled" variant="primary" className="mt-ws-3 self-start">
                  <Link href="/account">See plans</Link>
                </Button>
              ) : null}
            </div>
          ) : null}

          <section className="flex flex-col gap-ws-4" aria-labelledby="radar-suggested">
            <div className="flex items-center justify-between gap-ws-5">
              <h3 id="radar-suggested" className="typography-label-md text-ws-static-strong">From your brand kit</h3>
              <div className="flex items-center gap-ws-3">
                {hasKit ? (
                  <Button type="button" size="sm" preset="ghost" variant="secondary" disabled={busy !== null} onClick={() => void suggest()}>
                    <Button.Icon icon={SuggestIcon} />
                    {busy === "suggest" ? "Finding…" : suggestions.length ? "Find more" : "Suggest"}
                  </Button>
                ) : null}
                {suggestions.length > 1 && !atLimit ? (
                  <Button type="button" size="sm" preset="filled" variant="primary" disabled={busy !== null} onClick={() => void watchAll()}>
                    {busy === "all" ? "Adding…" : suggestions.length > limit - competitors.length ? `Watch top ${limit - competitors.length}` : "Watch all"}
                  </Button>
                ) : null}
              </div>
            </div>
            {suggestions.length ? (
              <ul className="flex flex-col">
                {suggestions.map((item) => (
                  <li key={item.name}>
                    <ListItem shouldDisplayCheckmark={false} className="w-full justify-start gap-ws-5 px-ws-0">
                      <BrandMark company={item.domain || item.name} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="typography-label-md truncate text-ws-static-strong">{item.name}</span>
                        {item.reason ? <span className="typography-body-sm line-clamp-2 text-ws-static-subtle">{item.reason}</span> : null}
                      </div>
                      <ListItem.Suffix className="ml-auto">
                        <Button type="button" size="sm" preset="border" variant="secondary" disabled={atLimit || busy !== null} onClick={() => void watch(item.name, { name: item.name, domain: item.domain })}>
                          {busy === item.name ? "Adding…" : "Watch"}
                        </Button>
                      </ListItem.Suffix>
                    </ListItem>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="typography-body-sm text-ws-static-subtle">
                {hasKit ? "No suggestions waiting. Ask for some, or add your own above." : <>Set up your brand and Adkin suggests competitors. <Link href="/onboarding" className="underline">Set up brand</Link></>}
              </p>
            )}
          </section>
        </Sidepanel.Content>
        <Sidepanel.Footer>
          <StatusBadge size="sm" shape="rounded" color="neutral">LinkedIn</StatusBadge>
          <span className="typography-body-sm text-ws-static-subtle">Meta ads come next.</span>
        </Sidepanel.Footer>
      </Sidepanel.Panel>
    </Sidepanel>
  );
}

function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip size="sm" delayDuration={500}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Content>
        <Tooltip.Label>{label}</Tooltip.Label>
      </Tooltip.Content>
    </Tooltip>
  );
}
