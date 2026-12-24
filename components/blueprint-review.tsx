"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, FormField, InlineAlert, SegmentedControl, StatusBadge, Textarea } from "@wideset/react";
import { EmptyState } from "@/components/empty-state";
import type { BlueprintOverview, ReviewItem } from "@/lib/blueprint/overview";
import type { Blueprint, Zone } from "@/lib/blueprint/shape";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

type View = "open" | "verified" | "wrong" | "rejected" | "families";
const VIEWS: { id: View; label: string }[] = [
  { id: "open", label: "To check" },
  { id: "verified", label: "Correct" },
  { id: "wrong", label: "Wrong" },
  { id: "rejected", label: "Not a reference" },
  { id: "families", label: "Layout families" },
];

const words = (code: string) => code.replace(/_/g, " ");
const dollars = (value: number) => `$${value < 1 ? value.toFixed(2) : value.toFixed(value < 10 ? 1 : 0)}`;
const pictureOf = (id: string) => `/api/admin/blueprints/picture?id=${encodeURIComponent(id)}`;
/** How often a running batch is asked for while the page is open. */
const ASK_EVERY_MS = 30_000;

async function call(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch("/api/admin/blueprints", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "That did not work. Try again.");
  return payload;
}

/** The boxes the model read, drawn over the ad or on an empty canvas of the same shape. */
function Zones({ zones, filled = false }: { zones: Zone[]; filled?: boolean }) {
  return (
    <span aria-hidden className="absolute inset-0">
      {[...zones].sort((a, b) => a.z - b.z).map((zone) => (
        <span
          key={zone.id}
          className={`absolute border-[1.5px] border-foreground shadow-[0_0_0_1px_var(--background)] ${filled ? "bg-ws-static-container" : ""}`}
          style={{ left: `${zone.box.x * 100}%`, top: `${zone.box.y * 100}%`, width: `${zone.box.w * 100}%`, height: `${zone.box.h * 100}%` }}
        >
          <span className={`typography-caption-sm absolute left-0 bg-ws-static-container px-ws-3 whitespace-nowrap text-ws-static-strong ${zone.box.h < 0.06 ? "bottom-full" : "top-0"}`}>{words(zone.role)}</span>
        </span>
      ))}
    </span>
  );
}

function Facts({ item, blueprint }: { item: ReviewItem; blueprint: Blueprint }) {
  const facts: [string, string][] = [
    ["Type", ARCHETYPE_FULL[blueprint.archetypeNo] ?? "Unknown"],
    ["Layout", words(blueprint.layoutCode)],
    ["Drawn as", item.family ?? "No family"],
    ["Hook", words(blueprint.copy.hookType)],
    ["Headline shape", blueprint.copy.formula],
    ["Picture", blueprint.visual.kind === "none" ? "None" : `${words(blueprint.visual.kind)}${blueprint.visual.brief ? `, ${blueprint.visual.brief}` : ""}`],
    ["The brand needs", item.requires.length ? item.requires.map(words).join(", ") : "Nothing special"],
    ["Craft", `${blueprint.craftScore} of 10`],
    ["Reuse", `${blueprint.reusability} of 10`],
    ...(item.defects.length ? [["Defects", item.defects.map(words).join(", ")] as [string, string]] : []),
  ];
  return (
    <dl className="grid grid-cols-[120px_1fr] gap-x-ws-7 gap-y-ws-5">
      {facts.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="typography-body-sm text-ws-static-subtle">{label}</dt>
          <dd className="typography-body-sm text-ws-static-strong first-letter:uppercase">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Check({ item, onVerdict, onNext }: { item: ReviewItem; onVerdict: (verdict: string, note: string) => void; onNext: () => void }) {
  const [note, setNote] = useState(item.note ?? "");
  const [ratio, setRatio] = useState(1);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || (event.target as HTMLElement | null)?.closest("input, textarea, [role=dialog]")) return;
      if (event.key === "1") onVerdict("correct", note);
      else if (event.key === "2" && note.trim()) onVerdict("wrong", note);
      else if (event.key === "3") onVerdict("reject", note);
      else if (event.key === "ArrowRight") onNext();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [note, onVerdict, onNext]);
  const blueprint = item.blueprint;
  if (!blueprint) return null;
  const frame = "relative w-full overflow-hidden rounded-ws-container-lg border border-ws-static-subtle bg-ws-static-background";
  return (
    <div className="grid grid-cols-1 gap-ws-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]">
      <figure className="flex flex-col gap-ws-5">
        <div className={frame} style={{ aspectRatio: ratio }}>
          {missing ? <span className="typography-body-sm absolute inset-0 grid place-items-center text-ws-static-subtle">The picture did not load</span> : null}
          <img src={pictureOf(item.id)} alt={`Ad by ${item.company}`} className="absolute inset-0 size-full object-contain" onError={() => setMissing(true)} onLoad={(event) => setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)} />
          <Zones zones={blueprint.zones} />
        </div>
        <figcaption className="typography-body-sm text-ws-static-subtle">{item.company}{item.curated ? ", picked by hand" : ""}</figcaption>
      </figure>
      <figure className="flex flex-col gap-ws-5">
        <div className={frame} style={{ aspectRatio: ratio }}><Zones zones={blueprint.zones} filled /></div>
        <figcaption className="typography-body-sm text-ws-static-subtle">What Adkin will build on</figcaption>
      </figure>
      <div className="flex flex-col gap-ws-12">
        <Facts item={item} blueprint={blueprint} />
        {item.second?.length ? (
          <div className="flex flex-col gap-ws-5">
            <h2 className="typography-label-strong-md text-ws-static-strong">The second model disagrees</h2>
            <ul className="flex flex-col gap-ws-3">{item.second.map((line) => <li key={line} className="typography-body-sm text-ws-static-base">{line}</li>)}</ul>
          </div>
        ) : item.second ? <p className="typography-body-sm text-ws-static-subtle">The second model read it the same way.</p> : null}
        <FormField label="What is wrong" htmlFor="blueprint-note" helperText="Needed when you mark it wrong.">
          <Textarea id="blueprint-note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </FormField>
        <div className="flex flex-wrap gap-ws-5">
          <Button size="md" preset="filled" variant="primary" onClick={() => onVerdict("correct", note)}>Correct</Button>
          <Button size="md" preset="border" variant="secondary" disabled={!note.trim()} onClick={() => onVerdict("wrong", note)}>Wrong</Button>
          <Button size="md" preset="border" variant="secondary" onClick={() => onVerdict("reject", note)}>Not a reference</Button>
          <Button size="md" preset="ghost" variant="secondary" onClick={onNext}>Skip</Button>
        </div>
        <p className="typography-caption-md text-ws-static-subtle">Keys: 1 correct, 2 wrong, 3 not a reference, → skip</p>
      </div>
    </div>
  );
}

/** Reading the library's ads into blueprints, and checking a sample of them by hand. For admins. */
export function BlueprintReview({ first }: { first: BlueprintOverview }) {
  const [data, setData] = useState(first);
  const [view, setView] = useState<View>("open");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/admin/blueprints");
    if (response.ok) setData((await response.json()) as BlueprintOverview);
  }, []);

  const waiting = data.running > 0 && data.ready.key && data.ready.table;
  useEffect(() => {
    if (!waiting) return;
    let stop = false;
    const ask = async () => {
      try {
        // Finished batches are saved one per request, until none is left that is done.
        for (let more = true; more && !stop; ) {
          const answer = await call({ action: "collect" });
          more = Boolean(answer.collected);
          if (more) await refresh();
        }
      } catch (reason) {
        if (!stop) setError(reason instanceof Error ? reason.message : "Could not collect the readings.");
      }
    };
    void ask();
    const timer = setInterval(() => void ask(), ASK_EVERY_MS);
    return () => { stop = true; clearInterval(timer); };
  }, [waiting, refresh]);

  async function send(scope: "pilot" | "all" | "second", label: string) {
    setBusy(label);
    setError(null);
    try {
      for (let left = 1; left > 0; ) {
        const answer = await call({ action: "send", scope });
        left = scope === "pilot" || !answer.sent ? 0 : Number(answer.left) || 0;
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send the ads.");
    } finally {
      await refresh();
      setBusy(null);
    }
  }

  async function readRadar() {
    setBusy("radar");
    setError(null);
    try {
      for (let left = 1; left > 0; ) {
        const answer = await call({ action: "radar" });
        // Nothing read this time means the rest will not be read either.
        left = answer.read ? Number(answer.left) || 0 : 0;
        if (!answer.read && Number(answer.failed)) setError(`${answer.failed} of the competitors' ads could not be read. Try again later.`);
        await refresh();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read the competitors' ads.");
    } finally {
      setBusy(null);
    }
  }

  const statusOf: Record<Exclude<View, "families">, string> = { open: "extracted", verified: "verified", wrong: "wrong", rejected: "rejected" };
  const shown = view === "families" ? [] : data.sample.filter((item) => item.status === statusOf[view] && item.blueprint);
  const queue = [...shown.filter((item) => !skipped.includes(item.id)), ...shown.filter((item) => skipped.includes(item.id))];
  const current = view === "open" ? queue[0] : undefined;
  const count = (status: string) => data.sample.filter((item) => item.status === status).length;
  const checked = count("verified") + count("wrong") + count("rejected");

  const verdict = useCallback((id: string, kind: string, note: string) => {
    const status = ({ correct: "verified", wrong: "wrong", reject: "rejected", undo: "extracted" } as const)[kind] ?? "extracted";
    let before: ReviewItem | undefined;
    setData((old) => {
      before = old.sample.find((item) => item.id === id);
      return { ...old, sample: old.sample.map((item) => (item.id === id ? { ...item, status, note: note || null } : item)) };
    });
    setError(null);
    call({ action: "review", id, verdict: kind, note }).catch((reason: Error) => {
      setError(reason.message);
      if (before) setData((old) => ({ ...old, sample: old.sample.map((item) => (item.id === id ? before! : item)) }));
    });
  }, []);
  const next = useCallback(() => current && setSkipped((old) => [...old.filter((id) => id !== current.id), current.id]), [current]);

  const blocked = !data.ready.table || !data.ready.key;
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-ws-12 px-ws-9 py-ws-12">
      <header className="flex flex-wrap items-start justify-between gap-ws-9">
        <div className="flex flex-col gap-ws-4">
          <h1 className="page-title">Blueprints</h1>
          <p className="typography-body-md max-w-[560px] text-ws-static-subtle">How each library ad is built: its zones, their order and what the layout needs. New ads are drawn from these, never from the ad itself.</p>
          <p role="status" className="typography-body-md text-ws-static-base">
            {data.read.toLocaleString("en")} of {data.total.toLocaleString("en")} ads read{data.failed ? `, ${data.failed} failed` : ""}{checked ? `, ${count("verified")} of ${checked} checked are correct` : ""}{data.spent ? `. ${dollars(data.spent)} spent so far` : ""}.
            {data.running ? ` ${data.running === 1 ? "One batch is" : `${data.running} batches are`} being read, usually within the hour.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-ws-5">
          {data.radar.left ? (
            <Button size="md" preset="border" variant="secondary" disabled={!data.ready.key || Boolean(busy)} onClick={() => void readRadar()}>{busy === "radar" ? `Reading, ${data.radar.left} left…` : `Read ${data.radar.left} ads by competitors, about ${dollars(data.radar.usd)}`}</Button>
          ) : null}
          {data.secondLeft && data.read >= 100 ? (
            <Button size="md" preset="border" variant="secondary" disabled={blocked || Boolean(busy)} onClick={() => void send("second", "second")}>{busy === "second" ? "Sending…" : `Second opinion on ${data.secondLeft}, about ${dollars(data.cost.second)}`}</Button>
          ) : null}
          {data.left && !data.read && !data.running ? (
            <Button size="md" preset="filled" variant="primary" disabled={blocked || Boolean(busy)} onClick={() => void send("pilot", "pilot")}>{busy === "pilot" ? "Sending…" : `Read the first 30, about ${dollars(data.cost.pilot)}`}</Button>
          ) : data.left && data.read ? (
            <Button size="md" preset="border" variant="secondary" disabled={blocked || Boolean(busy)} onClick={() => void send("all", "all")}>{busy === "all" ? "Sending…" : `Read the other ${data.left.toLocaleString("en")}, about ${dollars(data.cost.rest)}`}</Button>
          ) : null}
        </div>
      </header>

      {error ? <InlineAlert status="error" persistent message={error} /> : null}
      {!data.ready.table ? <InlineAlert status="info" persistent message="The blueprint tables are not in the database yet. Run the migration ad_blueprints first." /> : null}
      {data.ready.table && !data.ready.key ? <InlineAlert status="info" persistent message="Reading needs ANTHROPIC_API_KEY on the server." /> : null}

      <SegmentedControl aria-label="Show" size="sm" value={view} onValueChange={(value) => setView(value as View)}>
        {VIEWS.map((item) => (
          <SegmentedControl.Item key={item.id} value={item.id}>{item.label}{item.id === "families" ? "" : ` ${count(statusOf[item.id])}`}</SegmentedControl.Item>
        ))}
      </SegmentedControl>

      {view === "families" ? (
        <ul className="grid grid-cols-1 gap-ws-9 md:grid-cols-2">
          {data.families.map((family) => (
            <li key={family.id} className="flex flex-col gap-ws-7 rounded-ws-container-lg border border-ws-static-subtle p-ws-9">
              <div className="flex items-baseline justify-between gap-ws-7">
                <h2 className="typography-label-strong-md text-ws-static-strong">{family.label}</h2>
                <span className="typography-body-sm shrink-0 text-ws-static-subtle">{family.count} ads</span>
              </div>
              <p className="typography-body-sm text-ws-static-subtle">{family.about}</p>
              <div className="grid grid-cols-4 gap-ws-5">
                {family.examples.map((id) => <img key={id} src={pictureOf(id)} alt="" loading="lazy" className="aspect-square w-full rounded-ws-control-md border border-ws-static-subtle bg-ws-static-background object-cover" />)}
              </div>
            </li>
          ))}
        </ul>
      ) : view === "open" ? (
        current ? <Check key={current.id} item={current} onVerdict={(kind, note) => verdict(current.id, kind, note)} onNext={next} /> : (
          <EmptyState art="queue" title={data.read ? "All checked" : "Nothing to check yet"} description={data.read ? "Every ad of the sample has your verdict." : "Once the first ads are read, a sample of them shows up here, each beside its original."} />
        )
      ) : shown.length ? (
        <ul className="flex flex-col divide-y divide-ws-static-subtle">
          {shown.map((item) => (
            <li key={item.id} className="flex items-center gap-ws-9 py-ws-7">
              <img src={pictureOf(item.id)} alt="" loading="lazy" className="size-14 shrink-0 rounded-ws-control-md border border-ws-static-subtle object-cover" />
              <div className="flex min-w-0 flex-1 flex-col gap-ws-2">
                <span className="typography-label-md truncate text-ws-static-strong">{item.company}</span>
                <span className="typography-body-sm truncate text-ws-static-subtle">{item.note ?? `${item.family ?? "No family"}, craft ${item.craft ?? "unknown"}`}</span>
              </div>
              <StatusBadge color={view === "verified" ? "positive" : view === "wrong" ? "notice" : "negative"}>{VIEWS.find((entry) => entry.id === view)?.label}</StatusBadge>
              <Button size="sm" preset="ghost" variant="secondary" onClick={() => verdict(item.id, "undo", "")}>Check again</Button>
            </li>
          ))}
        </ul>
      ) : <EmptyState art="queue" title="Nothing here" description="Ads you mark this way are listed here." />}
    </div>
  );
}
