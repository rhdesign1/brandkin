"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, FormField, InlineAlert, SegmentedControl, Table, Textarea, TextInput } from "@wideset/react";
import { EmptyState } from "@/components/empty-state";
import type { EvalOverview, EvalPictureView, RatedItem, RateItem, VersionView } from "@/lib/eval/overview";
import type { Rating, Result } from "@/lib/eval/summary";
import { storedKit } from "@/lib/generate/stored-kit";

const VERDICTS: { id: Rating; label: string }[] = [
  { id: "as_is", label: "Usable as is" },
  { id: "edits", label: "Small edits" },
  { id: "no", label: "Not usable" },
];
/** Briefs made at the same time. */
const AT_ONCE = 2;
/** Height the pictures of one ad may take. */
const TALL = 600;

const dollars = (value: number) => `$${value < 10 ? value.toFixed(2) : value.toFixed(0)}`;
const percent = (part: number, of: number) => (of ? `${Math.round((part / of) * 100)}%` : "None rated");
const ads = (count: number) => `${count} ${count === 1 ? "ad" : "ads"}`;

async function call(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch("/api/admin/evaluate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "That did not work. Try again.");
  return payload;
}

/** One ad in all its sizes, side by side at the same height. */
function Pictures({ pictures }: { pictures: EvalPictureView[] }) {
  const ratios = pictures.map((picture) => picture.width / picture.height);
  return (
    <div className="flex w-full items-start gap-ws-9" style={{ maxWidth: TALL * ratios.reduce((sum, ratio) => sum + ratio, 0) }}>
      {pictures.map((picture, index) => (
        <img key={picture.src} src={picture.src} alt={pictures.length > 1 ? `The ad, size ${index + 1} of ${pictures.length}` : "The ad"} className="min-w-0 rounded-ws-container-lg border border-ws-static-subtle bg-ws-static-background" style={{ flex: `${ratios[index] * 100} 1 0`, aspectRatio: ratios[index] }} />
      ))}
    </div>
  );
}

function Rate({ item, onRate, onBack }: { item: RateItem; onRate: (rating: Rating, comment: string) => void; onBack: (() => void) | null }) {
  const [comment, setComment] = useState("");
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || (event.target as HTMLElement | null)?.closest("input, textarea, [role=dialog]")) return;
      const verdict = VERDICTS[Number(event.key) - 1];
      if (verdict) onRate(verdict.id, comment);
      else if (event.key === "ArrowLeft") onBack?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [comment, onRate, onBack]);
  return (
    <div className="grid grid-cols-1 gap-ws-12 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Pictures pictures={item.pictures} />
      <div className="flex flex-col gap-ws-12">
        <div className="flex flex-col gap-ws-4">
          <h2 className="typography-label-strong-md text-ws-static-strong">{item.brand}</h2>
          <p className="typography-body-md text-ws-static-base">{item.brief}</p>
          <p className="typography-body-sm text-ws-static-subtle">{item.type}</p>
        </div>
        <FormField label="What is wrong with it" htmlFor="eval-comment" helperText="Optional. It helps to find what to change next.">
          <Textarea id="eval-comment" rows={3} value={comment} onChange={(event) => setComment(event.target.value)} />
        </FormField>
        <div className="flex flex-col gap-ws-5">
          <div className="flex flex-wrap gap-ws-5">
            {VERDICTS.map((verdict) => <Button key={verdict.id} size="md" preset="border" variant="secondary" onClick={() => onRate(verdict.id, comment)}>{verdict.label}</Button>)}
          </div>
          {onBack ? <Button size="md" preset="ghost" variant="secondary" className="self-start" onClick={onBack}>Back to the last ad</Button> : null}
        </div>
        <p className="typography-caption-md text-ws-static-subtle">Keys: 1 usable as is, 2 small edits, 3 not usable, ← back</p>
      </div>
    </div>
  );
}

function ResultRow({ version, stage, result }: { version: VersionView; stage: string; result: Result }) {
  const usable = result.asIs + result.edits;
  return (
    <Table.Row>
      <Table.Cell>{version.label}<Table.CellDescription>{stage}</Table.CellDescription></Table.Cell>
      <Table.Cell align="right">{percent(usable, result.rated)}{result.rated ? <Table.CellDescription>{`likely ${result.range[0]} to ${result.range[1]}%`}</Table.CellDescription> : null}</Table.Cell>
      <Table.Cell align="right">{result.asIs}</Table.Cell>
      <Table.Cell align="right">{result.edits}</Table.Cell>
      <Table.Cell align="right">{result.no}</Table.Cell>
      <Table.Cell align="right">{result.held}</Table.Cell>
      <Table.Cell align="right">{dollars(result.usd)}</Table.Cell>
      <Table.Cell align="right">{`${Math.round(result.ms / 1000)} s`}</Table.Cell>
    </Table.Row>
  );
}

function Results({ data, onAgain }: { data: EvalOverview; onAgain: (item: RatedItem) => void }) {
  const [view, setView] = useState<Rating>("no");
  const { results } = data;
  if (!results) return null;
  const shown = results.items.filter((item) => item.rating === view);
  return (
    <div className="flex flex-col gap-ws-12">
      <div className="flex flex-col gap-ws-7">
        <div className="overflow-x-auto">
          <Table size="md" className="min-w-[860px]">
            <Table.Head>
              <Table.Row>
                <Table.Header>Version</Table.Header>
                <Table.Header align="right">Usable</Table.Header>
                <Table.Header align="right">As is</Table.Header>
                <Table.Header align="right">Small edits</Table.Header>
                <Table.Header align="right">Not usable</Table.Header>
                <Table.Header align="right">Held back</Table.Header>
                <Table.Header align="right">Cost per ad</Table.Header>
                <Table.Header align="right">Time</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {[...data.versions].reverse().filter((version) => version.made).flatMap((version) => [
                <ResultRow key={version.id} version={version} stage="After the check, as people get it" result={version.checked} />,
                <ResultRow key={`${version.id}-plain`} version={version} stage="Before the check" result={version.plain} />,
              ])}
            </Table.Body>
          </Table>
        </div>
        {results.apart !== null ? (
          <p className="typography-body-md text-ws-static-base">{results.apart ? "The last two versions differ by more than chance would explain." : "The last two versions are too close to tell apart. The difference may be chance."}</p>
        ) : null}
        {data.unpriced.length ? <p className="typography-body-sm text-ws-static-subtle">{`The cost leaves out ${data.unpriced.join(", ")}, whose price is not known.`}</p> : null}
      </div>
      <div className="-my-ws-3 overflow-x-auto py-ws-3">
        <SegmentedControl aria-label="Rated ads" size="sm" className="w-max whitespace-nowrap" value={view} onValueChange={(value) => setView(value as Rating)}>
          {[...VERDICTS].reverse().map((verdict) => <SegmentedControl.Item key={verdict.id} value={verdict.id}>{`${verdict.label} ${results.items.filter((item) => item.rating === verdict.id).length}`}</SegmentedControl.Item>)}
        </SegmentedControl>
      </div>
      {shown.length ? (
        <ul className="flex flex-col divide-y divide-ws-static-subtle">
          {shown.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-ws-9 py-ws-7 sm:flex-nowrap">
              <a href={item.pictures[0]?.src} target="_blank" rel="noreferrer" aria-label="Open the ad" className="shrink-0"><img src={item.pictures[0]?.src} alt="" loading="lazy" className="size-20 rounded-ws-control-md border border-ws-static-subtle bg-ws-static-background object-contain" /></a>
              <div className="flex min-w-[180px] flex-1 flex-col gap-ws-2 sm:min-w-0">
                <span className="typography-label-md text-ws-static-strong">{item.comment ?? item.brief}</span>
                <span className="typography-body-sm text-ws-static-subtle">{[item.brand, item.type, item.version, item.stage].filter(Boolean).join(", ")}</span>
                {item.notes.length ? <span className="typography-body-sm text-ws-static-subtle">{`The check said: ${item.notes.join(" ")}`}</span> : null}
              </div>
              <Button size="sm" preset="ghost" variant="secondary" onClick={() => onAgain(item)}>Rate again</Button>
            </li>
          ))}
        </ul>
      ) : <EmptyState art="queue" title="Nothing here" description="Ads you rate this way are listed here." />}
    </div>
  );
}

/** Making the fixed briefs with a version of the generator, rating its ads blind, and what came of it. For admins. */
export function Evaluation({ first }: { first: EvalOverview }) {
  const [data, setData] = useState(first);
  const [view, setView] = useState<"rate" | "results">(first.results ? "results" : "rate");
  const [label, setLabel] = useState("");
  const [naming, setNaming] = useState(false);
  const [making, setMaking] = useState<{ done: number; of: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [given, setGiven] = useState<RateItem[]>([]);
  const [held, setHeld] = useState<string | null>(null);
  const stop = useRef(false);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/admin/evaluate");
    if (response.ok) setData((await response.json()) as EvalOverview);
  }, []);

  const version = data.versions[data.versions.length - 1];
  const complete = Boolean(version && !version.left.length);
  // The form for a new version stays behind its button while a version is there to finish or rate.
  const fresh = !version || naming;
  const next = fresh || !version.made ? data.trial : version.left;
  const price = dollars(next.length * data.usdPerBrief);
  const ready = data.ready.table && data.ready.models;

  async function make() {
    setError(null);
    stop.current = false;
    setMaking({ done: 0, of: next.length });
    try {
      const id = fresh ? String((await call({ action: "start", label, kit: storedKit() })).id) : version.id;
      setNaming(false);
      setLabel("");
      const waiting = fresh ? [...next] : next.filter((brief) => version.left.includes(brief));
      let failed = 0;
      // Two failures mean something is wrong for all of them, and each one costs money.
      const work = async () => {
        while (waiting.length && !stop.current && failed < 2) {
          const brief = waiting.shift();
          try {
            await call({ action: "make", version: id, brief });
          } catch (reason) {
            failed += 1;
            setError(reason instanceof Error ? reason.message : "Some ads could not be made.");
          }
          setMaking((old) => old && { ...old, done: old.done + 1 });
          await refresh();
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, work));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The version could not be started.");
    } finally {
      await refresh().catch(() => undefined);
      setMaking(null);
    }
  }

  // An ad made meanwhile may come earlier in the order. The one being looked at stays.
  const rated = new Set(given.map((item) => item.id));
  const queue = data.queue.filter((item) => !rated.has(item.id));
  const current = queue.find((item) => item.id === held) ?? queue[0];
  const currentId = current?.id ?? null;
  useEffect(() => setHeld(currentId), [currentId]);

  const rate = useCallback((rating: Rating, comment: string) => {
    if (!current) return;
    setGiven((old) => [...old, current]);
    setError(null);
    call({ action: "rate", id: current.id, rating, comment }).then(
      () => { if (queue.length === 1) void refresh(); },
      (reason: Error) => {
        setError(reason.message);
        setGiven((old) => old.filter((item) => item.id !== current.id));
      },
    );
  }, [current, queue.length, refresh]);

  const takeBack = useCallback(async (id: string) => {
    setError(null);
    try {
      await call({ action: "rate", id, rating: null });
      await refresh();
      setGiven((old) => old.filter((item) => item.id !== id));
      setHeld(id);
      setView("rate");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That did not work. Try again.");
    }
  }, [refresh]);
  const last = given[given.length - 1];
  const back = useCallback(() => { if (last) void takeBack(last.id); }, [last, takeBack]);

  const spent = data.versions.reduce((sum, item) => sum + item.spent, 0);
  const emphasis = queue.length ? { preset: "border", variant: "secondary" } as const : { preset: "filled", variant: "primary" } as const;
  const button = `Make ${fresh || !version.made ? `the first ${next.length}` : `the other ${next.length}`} briefs, about ${price}`;
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-ws-12 px-ws-9 py-ws-12">
      <header className="flex flex-wrap items-end justify-between gap-ws-9">
        <div className="flex flex-col gap-ws-4">
          <h1 className="page-title">Evaluation</h1>
          <p className="typography-body-md max-w-[560px] text-ws-static-subtle">{`The same ${data.briefs} briefs for three brands, made by each version of the generator. You rate the ads without knowing which version made them.`}</p>
          <p role="status" className="typography-body-md text-ws-static-base">
            {making ? `Making the ads, ${making.done} of ${making.of} briefs done. Keep this page open.` : version ? `${version.label}: ${version.made} of ${data.briefs} briefs made. ${dollars(spent)} spent so far.` : "No version has been made yet."}
          </p>
        </div>
        {making ? (
          <Button size="md" preset="border" variant="secondary" onClick={() => { stop.current = true; }}>Stop after this one</Button>
        ) : complete && !naming ? (
          <Button size="md" {...emphasis} onClick={() => setNaming(true)}>Start a new version</Button>
        ) : !fresh ? (
          <div className="flex flex-wrap gap-ws-5">
            <Button size="md" preset="ghost" variant="secondary" onClick={() => setNaming(true)}>Start a new version</Button>
            <Button size="md" {...emphasis} disabled={!ready} onClick={() => void make()}>{button}</Button>
          </div>
        ) : null}
      </header>

      {error ? <InlineAlert status="error" persistent message={error} /> : null}
      {!data.ready.table ? <InlineAlert status="info" persistent message="The evaluation tables are not in the database yet. Run the migration evaluation first." /> : null}
      {data.ready.table && !data.ready.models ? <InlineAlert status="info" persistent message="Making ads needs a key for a copy model on the server." /> : null}
      {data.ready.models && !data.ready.claude ? <InlineAlert status="warning" persistent message={data.ready.judge === "none" ? "No model plans or checks the ads: the keys for Claude and Gemini are missing on the server." : `Claude's key is missing on the server (ANTHROPIC_API_KEY), so ${data.ready.judge} plans and checks the ads in its place.`} /> : null}

      {fresh && !making ? (
        <form className="flex max-w-[560px] flex-col gap-ws-9" onSubmit={(event) => { event.preventDefault(); void make(); }}>
          <FormField label="What is different in this version" htmlFor="eval-label" helperText={`Three briefs come first, one for each brand, ${ads(data.trial.length * data.adsPerBrief)} together. The other ${data.briefs - data.trial.length} follow when you say so.`}>
            <TextInput id="eval-label" maxLength={120} value={label} onChange={(event) => setLabel(event.target.value)} />
          </FormField>
          <div className="flex flex-wrap gap-ws-5">
            <Button type="submit" size="md" {...emphasis} disabled={!ready || !label.trim()}>{button}</Button>
            {naming ? <Button size="md" preset="ghost" variant="secondary" onClick={() => setNaming(false)}>Cancel</Button> : null}
          </div>
        </form>
      ) : null}

      {data.versions.length ? (
        <>
          <SegmentedControl aria-label="Show" size="sm" className="w-max whitespace-nowrap" value={view} onValueChange={(value) => setView(value as "rate" | "results")}>
            <SegmentedControl.Item value="rate">{`To rate ${queue.length}`}</SegmentedControl.Item>
            <SegmentedControl.Item value="results">Results</SegmentedControl.Item>
          </SegmentedControl>
          {view === "rate" ? (
            current ? <Rate key={current.id} item={current} onRate={rate} onBack={last ? back : null} /> : (
              <EmptyState art="queue" title={data.rated + given.length ? "All rated" : "Nothing to rate yet"} description={data.rated + given.length ? "Every ad has your rating. The results show how the versions compare." : "The first ads show up here as soon as they are made."} />
            )
          ) : data.results ? <Results data={data} onAgain={(item) => void takeBack(item.id)} /> : (
            <EmptyState art="queue" title="Rate every ad first" description={queue.length ? `${ads(queue.length)} still ${queue.length === 1 ? "has" : "have"} no rating. The results stay hidden until then, so they cannot sway you.` : "The results show up once ads are made and rated."} />
          )}
        </>
      ) : null}
    </div>
  );
}
