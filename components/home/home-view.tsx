"use client";

import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft01Icon,
  ArrowUp02Icon,
  Cancel01Icon,
  InformationCircleIcon,
  LibraryIcon,
  PlayIcon,
  Radar01Icon,
  SparklesIcon,
  Upload01Icon,
} from "@hugeicons/core-free-icons";
import { Button, IconButton, ListItem, Select, Textarea, Tooltip } from "@/components/ws";
import { Hi, hi } from "@/components/hugeicon";
import { AppShell, Crumb } from "@/components/app-shell";
import type { AccountProfile } from "@/components/account-menu";
import { estimateRun, formatCost } from "@/lib/generate/estimate";
import { GOALS } from "@/lib/generate/references";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

const SendIcon = hi(ArrowUp02Icon);
const RemoveIcon = hi(Cancel01Icon);
const BackIcon = hi(ArrowLeft01Icon);
const UploadIcon = hi(Upload01Icon);
const LibrarySlot = hi(LibraryIcon);
const RadarSlot = hi(Radar01Icon);
const SuggestIcon = hi(SparklesIcon);

/** Enough for a folder of someone's ads, small enough that the browser keeps every preview in memory. */
const MAX_FILES = 50;
/** Videos can be large; anything past this is skipped with a note instead of stalling the page. */
const MAX_BYTES = 100 * 1024 * 1024;

type Attachment = { id: string; file: File; url: string; kind: "image" | "video" };
type Choice = { value: string; label: string };

const TYPE_OPTIONS: Choice[] = Object.entries(ARCHETYPE_FULL).map(([no, label]) => ({ value: no, label }));
const GOAL_OPTIONS: Choice[] = GOALS.map((goal) => ({ value: goal.id, label: goal.label }));
const FORMAT_OPTIONS: Choice[] = [
  { value: "meta-1-1", label: "Meta 1:1" },
  { value: "meta-4-5", label: "Meta 4:5" },
  { value: "meta-9-16", label: "Meta 9:16" },
  { value: "li-1-2-1", label: "LinkedIn 1.2:1" },
  { value: "li-1-1", label: "LinkedIn 1:1" },
];
/** Width over height for each format, so the waiting cards already have the ad's shape. */
const FORMAT_RATIO: Record<string, string> = {
  "meta-1-1": "1 / 1",
  "meta-4-5": "4 / 5",
  "meta-9-16": "9 / 16",
  "li-1-2-1": "1.2 / 1",
  "li-1-1": "1 / 1",
};

const SUGGESTIONS: { text: string; type?: string; goal?: string }[] = [
  { text: "Turn our best customer quote into a LinkedIn ad", type: "4", goal: "demo" },
  { text: "Ads for our new feature, in the style of the ads I uploaded", goal: "launch" },
  { text: "A before and after ad that shows the time we save", type: "2", goal: "trial" },
  { text: "Invite heads of marketing to our next webinar", goal: "event" },
];

function fileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function pick(files: FileList | File[] | null | undefined): File[] {
  return Array.from(files ?? []).filter((file) => file.type.startsWith("image/") || file.type.startsWith("video/"));
}

function labelOf(options: Choice[], value: string): string | null {
  return options.find((item) => item.value === value)?.label ?? null;
}

function ChipSelect({ label, options, value, onChange }: { label: string; options: Choice[]; value: string; onChange: (value: string) => void }) {
  const selected = labelOf(options, value);
  return (
    <Select value={value} onValueChange={(next) => onChange(String(next))}>
      <Select.Trigger aria-label={label} size="sm" preset="border" className="w-auto min-w-0 rounded-ws-control-full">
        <span className={selected ? "truncate" : "truncate text-ws-static-subtle"}>{selected ?? label}</span>
      </Select.Trigger>
      <Select.Content>
        {options.map((item) => (
          <Select.Option key={item.value} value={item.value} textValue={item.label}>
            <ListItem.Label>{item.label}</ListItem.Label>
          </Select.Option>
        ))}
      </Select.Content>
    </Select>
  );
}

function Thumb({ item, onRemove, size = "md" }: { item: Attachment; onRemove?: () => void; size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-ws-16" : "size-ws-19";
  return (
    <div className={`group relative ${box} shrink-0 overflow-hidden rounded-ws-container-sm border border-ws-static-subtle bg-ws-static-background`}>
      {item.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.url} alt={item.file.name} className="size-full object-cover" />
      ) : (
        <>
          <video src={item.url} muted playsInline preload="metadata" className="size-full object-cover" aria-label={item.file.name} />
          <span className="absolute inset-0 grid place-items-center text-ws-static-inverse-foreground">
            <Hi icon={PlayIcon} size={16} />
          </span>
        </>
      )}
      {onRemove ? (
        <IconButton
          type="button"
          icon={RemoveIcon}
          aria-label={`Remove ${item.file.name}`}
          size="xs"
          preset="filled"
          variant="inverse"
          className="absolute top-ws-2 right-ws-2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          onClick={onRemove}
        />
      ) : null}
    </div>
  );
}

/** Three ads fanned out: what Home makes, in place of an icon. */
function AdStack() {
  const card = "absolute inset-0 overflow-hidden rounded-ws-container-sm border border-ws-static-subtle bg-ws-static-container p-ws-3 home-soft-shadow";
  return (
    <div aria-hidden className="relative h-ws-22 w-ws-20">
      <div className={`${card} -translate-x-1/2 -rotate-12`}>
        <div className="h-1/2 rounded-ws-control-sm bg-ws-static-background" />
        <div className="mt-ws-2 h-ws-2 w-3/4 rounded-ws-control-full bg-ws-static-background" />
      </div>
      <div className={`${card} translate-x-1/2 rotate-12`}>
        <div className="h-1/2 rounded-ws-control-sm bg-ws-static-background" />
        <div className="mt-ws-2 h-ws-2 w-3/4 rounded-ws-control-full bg-ws-static-background" />
      </div>
      <div className={`${card} flex flex-col`}>
        <div className="h-ws-2 w-1/2 rounded-ws-control-full bg-ws-static-foreground" />
        <div className="mt-ws-2 h-ws-2 w-3/4 rounded-ws-control-full bg-ws-static-background" />
        <div className="mt-auto h-1/2 rounded-ws-control-sm bg-ws-non-semantic-green-subtle" />
      </div>
    </div>
  );
}

function CostHint({ images, videos }: { images: number; videos: number }) {
  const estimate = estimateRun({ images, videos });
  return (
    <Tooltip size="sm" delayDuration={200}>
      <Tooltip.Trigger asChild>
        <button type="button" className="flex items-center gap-ws-3 rounded-ws-control-sm px-ws-3 typography-label-sm text-ws-static-subtle outline-none focus-visible:underline">
          <span>About {formatCost(estimate.total)} for {estimate.variants} ads</span>
          <Hi icon={InformationCircleIcon} size={14} />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Content side="top">
        <Tooltip.Label>Estimated cost of this run</Tooltip.Label>
        <Tooltip.Description>
          {estimate.lines.map((line) => `${line.label}: ${formatCost(line.amount)}`).join(" · ")}
        </Tooltip.Description>
      </Tooltip.Content>
    </Tooltip>
  );
}

type Sent = { prompt: string; files: Attachment[]; type: string; goal: string; format: string };
type ChatLine = { from: "you" | "adkin"; text: string };

function RunView({ run, onBack }: { run: Sent; onBack: () => void }) {
  const images = run.files.filter((item) => item.kind === "image").length;
  const videos = run.files.length - images;
  const estimate = estimateRun({ images, videos });
  const ratio = FORMAT_RATIO[run.format] ?? "1 / 1";
  const tags = [labelOf(TYPE_OPTIONS, run.type), labelOf(GOAL_OPTIONS, run.goal), labelOf(FORMAT_OPTIONS, run.format)].filter(Boolean);
  const [lines, setLines] = useState<ChatLine[]>([
    {
      from: "adkin",
      text: `Four ads in your brand, about ${formatCost(estimate.total)}. Generating from Home is not connected yet, so these cards stay empty for now.`,
    },
  ]);
  const [reply, setReply] = useState("");

  function send() {
    const text = reply.trim();
    if (!text) return;
    setLines((current) => [...current, { from: "you", text }]);
    setReply("");
  }

  return (
    <div className="flex min-h-0 flex-1">
      <section aria-label="Chat" className="flex w-full max-w-sm min-w-0 shrink-0 flex-col border-r border-ws-static-subtle">
        <div className="flex items-center gap-ws-5 px-ws-7 pt-ws-7">
          <Button type="button" size="sm" preset="ghost" variant="secondary" onClick={onBack}>
            <Button.Icon icon={BackIcon} />
            New prompt
          </Button>
        </div>
        <div className="min-h-0 flex-1 space-y-ws-9 overflow-auto px-ws-9 py-ws-9">
          <div className="ml-auto max-w-full space-y-ws-5 rounded-ws-container-md bg-ws-static-background p-ws-7">
            {run.prompt ? <p className="typography-body-md whitespace-pre-wrap text-ws-static-strong">{run.prompt}</p> : null}
            {run.files.length ? (
              <div className="space-y-ws-3">
                <div className="flex flex-wrap gap-ws-3">
                  {run.files.slice(0, 6).map((item) => <Thumb key={item.id} item={item} size="sm" />)}
                  {run.files.length > 6 ? (
                    <span className="grid size-ws-16 place-items-center rounded-ws-container-sm border border-ws-static-subtle typography-label-sm text-ws-static-subtle">
                      +{run.files.length - 6}
                    </span>
                  ) : null}
                </div>
                <p className="typography-caption-md text-ws-static-subtle">
                  {run.files.length} {run.files.length === 1 ? "file" : "files"} attached
                </p>
              </div>
            ) : null}
            {tags.length ? <p className="typography-caption-md text-ws-static-subtle">{tags.join(" · ")}</p> : null}
          </div>
          {lines.map((line, index) =>
            line.from === "adkin" ? (
              <p key={index} className="typography-body-md text-ws-static-base">{line.text}</p>
            ) : (
              <p key={index} className="ml-auto w-fit max-w-full rounded-ws-container-md bg-ws-static-background p-ws-7 typography-body-md whitespace-pre-wrap text-ws-static-strong">
                {line.text}
              </p>
            ),
          )}
        </div>
        <div className="p-ws-7">
          <div className="flex items-end gap-ws-3 rounded-ws-container-md border border-ws-static-base bg-ws-static-container p-ws-3">
            <Textarea
              aria-label="Reply"
              value={reply}
              rows={1}
              resize="none"
              size="md"
              placeholder="Reply, or say make it bolder"
              className="composer-bare min-h-0 flex-1"
              contentClassName="px-ws-3"
              onChange={(event) => setReply(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  send();
                }
              }}
            />
            <IconButton type="button" icon={SendIcon} aria-label="Send" size="sm" preset="filled" variant="primary" className="rounded-ws-control-full" disabled={!reply.trim()} onClick={send} />
          </div>
        </div>
      </section>
      <section aria-label="Ads" aria-busy="true" className="min-w-0 flex-1 overflow-auto p-ws-12">
        <div className="mx-auto grid max-w-2xl grid-cols-2 gap-ws-9">
          {Array.from({ length: estimate.variants }, (_, index) => (
            <div key={index} className="space-y-ws-5">
              <div className="w-full animate-pulse rounded-ws-container-md bg-ws-static-background" style={{ aspectRatio: ratio }} />
              <div className="h-ws-7 w-2/3 animate-pulse rounded-ws-control-sm bg-ws-static-background" />
              <div className="h-ws-7 w-1/3 animate-pulse rounded-ws-control-sm bg-ws-static-background" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function HomeView({ admin, pending, clerk, profile }: { admin: boolean; pending: number | null; clerk: boolean; profile?: AccountProfile | null }) {
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [type, setType] = useState("");
  const [goal, setGoal] = useState("");
  const [format, setFormat] = useState("meta-1-1");
  const [dragging, setDragging] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [run, setRun] = useState<Sent | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const depth = useRef(0);
  const urls = useRef(new Set<string>());

  // Previews are object URLs: let them go when the page does.
  useEffect(() => () => { for (const url of urls.current) URL.revokeObjectURL(url); }, []);

  const counts = useMemo(() => {
    const images = files.filter((item) => item.kind === "image").length;
    return { images, videos: files.length - images };
  }, [files]);

  function add(incoming: File[]) {
    if (!incoming.length) return;
    setFiles((current) => {
      const seen = new Set(current.map((item) => fileKey(item.file)));
      const room = MAX_FILES - current.length;
      let tooBig = 0;
      let skipped = 0;
      const next: Attachment[] = [];
      for (const file of incoming) {
        if (seen.has(fileKey(file))) continue;
        if (file.size > MAX_BYTES) { tooBig += 1; continue; }
        if (next.length >= room) { skipped += 1; continue; }
        seen.add(fileKey(file));
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        next.push({ id: `${fileKey(file)}:${Math.random().toString(36).slice(2)}`, file, url, kind: file.type.startsWith("video/") ? "video" : "image" });
      }
      const notes: string[] = [];
      if (skipped) notes.push(`Kept the first ${MAX_FILES} files. ${skipped} more were left out.`);
      if (tooBig) notes.push(`${tooBig} ${tooBig === 1 ? "file is" : "files are"} over 100 MB and ${tooBig === 1 ? "was" : "were"} skipped.`);
      setNote(notes.length ? notes.join(" ") : null);
      return [...current, ...next];
    });
  }

  function remove(id: string) {
    setFiles((current) => {
      const gone = current.find((item) => item.id === id);
      if (gone) { URL.revokeObjectURL(gone.url); urls.current.delete(gone.url); }
      return current.filter((item) => item.id !== id);
    });
    setNote(null);
  }

  function clear() {
    for (const item of files) { URL.revokeObjectURL(item.url); urls.current.delete(item.url); }
    setFiles([]);
    setNote(null);
  }

  const ready = Boolean(draft.trim() || files.length);

  function submit() {
    if (!ready) return;
    setRun({ prompt: draft.trim(), files, type, goal, format });
  }

  function onDrag(event: DragEvent) {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    if (event.type === "dragenter") { depth.current += 1; setDragging(true); }
    if (event.type === "dragleave") { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false); }
  }

  function onDrop(event: DragEvent) {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    depth.current = 0;
    setDragging(false);
    add(pick(event.dataTransfer.files));
  }

  function onPaste(event: ClipboardEvent) {
    const pasted = pick(event.clipboardData.files);
    if (!pasted.length) return;
    event.preventDefault();
    add(pasted);
  }

  return (
    <AppShell active="home" crumb={<Crumb items={["Home"]} />} admin={admin} pending={pending} clerk={clerk} profile={profile} scroll={!run}>
      {run ? (
        <RunView run={run} onBack={() => setRun(null)} />
      ) : (
        <div className="flex min-h-full flex-col items-center justify-center px-ws-9 py-ws-14">
          <div className="flex w-full max-w-2xl flex-col items-center">
            <AdStack />
            <h1 className="mt-ws-12 text-center typography-title-lg text-ws-static-strong">What ads should we make?</h1>
            <p className="mt-ws-5 text-center typography-body-md text-ws-static-subtle">
              Describe the ad, or drop in ads you like. Adkin makes four in your brand.
            </p>

            <div className="relative mt-ws-14 w-full">
            <div
              className="relative w-full rounded-ws-container-lg bg-ws-static-background p-ws-3"
              onDragEnter={onDrag}
              onDragOver={onDrag}
              onDragLeave={onDrag}
              onDrop={onDrop}
            >
              <div className="flex flex-wrap items-center gap-ws-2 px-ws-3 pb-ws-3">
                <Button type="button" size="sm" preset="ghost" variant="secondary" onClick={() => picker.current?.click()}>
                  <Button.Icon icon={UploadIcon} />
                  Upload ads
                </Button>
                <Button asChild size="sm" preset="ghost" variant="secondary">
                  <Link href="/">
                    <Button.Icon icon={LibrarySlot} />
                    From the library
                  </Link>
                </Button>
                <Button asChild size="sm" preset="ghost" variant="secondary">
                  <Link href="/radar">
                    <Button.Icon icon={RadarSlot} />
                    From competitors
                  </Link>
                </Button>
              </div>
              <input
                ref={picker}
                type="file"
                multiple
                accept="image/*,video/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => { add(pick(event.target.files)); event.target.value = ""; }}
              />

              <div
                data-dragging={dragging ? "" : undefined}
                className="relative rounded-ws-container-md border border-ws-static-subtle bg-ws-static-container home-soft-shadow data-dragging:border-dashed data-dragging:border-ws-static-strong"
              >
                {dragging ? (
                  <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-ws-container-md bg-ws-static-container">
                    <span className="flex items-center gap-ws-5 typography-label-md text-ws-static-strong">
                      <Hi icon={Upload01Icon} size={16} />
                      Drop ads to add them, up to {MAX_FILES}
                    </span>
                  </div>
                ) : null}

                {files.length ? (
                  <div className="px-ws-7 pt-ws-7">
                    <div className="scroll-hide flex gap-ws-3 overflow-x-auto pb-ws-2">
                      {files.map((item) => <Thumb key={item.id} item={item} onRemove={() => remove(item.id)} />)}
                    </div>
                    <div className="mt-ws-3 flex items-center gap-ws-5 typography-caption-md text-ws-static-subtle">
                      <span>
                        {files.length} of {MAX_FILES} files
                      </span>
                      <button type="button" className="underline-offset-4 hover:underline focus-visible:underline outline-none" onClick={clear}>
                        Remove all
                      </button>
                    </div>
                  </div>
                ) : null}
                {note ? <p className="px-ws-7 pt-ws-3 typography-caption-md text-ws-static-subtle">{note}</p> : null}

                <div className="flex items-start gap-ws-5 p-ws-5">
                  <Textarea
                    ref={field}
                    aria-label="Describe the ads"
                    value={draft}
                    rows={3}
                    resize="none"
                    size="md"
                    placeholder="Describe the ad you want, or drop in a folder of ads you like"
                    className="composer-bare min-h-0 flex-1"
                    contentClassName="px-ws-3"
                    onChange={(event) => setDraft(event.target.value)}
                    onPaste={onPaste}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        submit();
                      }
                    }}
                  />
                  <IconButton
                    type="button"
                    icon={SendIcon}
                    aria-label="Generate"
                    size="md"
                    preset="filled"
                    variant="primary"
                    className="rounded-ws-control-full"
                    disabled={!ready}
                    onClick={submit}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-ws-3 px-ws-7 pb-ws-7">
                  <ChipSelect label="Ad type" options={TYPE_OPTIONS} value={type} onChange={setType} />
                  <ChipSelect label="Goal" options={GOAL_OPTIONS} value={goal} onChange={setGoal} />
                  <ChipSelect label="Format" options={FORMAT_OPTIONS} value={format} onChange={setFormat} />
                  <span className="flex-1" />
                  <CostHint images={counts.images} videos={counts.videos} />
                </div>
              </div>
            </div>

            </div>

            <div className="relative mt-ws-14 w-full">
              <p className="px-ws-5 typography-label-sm text-ws-static-subtle">Suggestions</p>
              <ul className="mt-ws-3 flex flex-col">
                {SUGGESTIONS.map((item) => (
                  <li key={item.text}>
                    <Button
                      type="button"
                      size="md"
                      preset="ghost"
                      variant="secondary"
                      className="w-full justify-start text-ws-static-base"
                      onClick={() => {
                        setDraft(item.text);
                        if (item.type) setType(item.type);
                        if (item.goal) setGoal(item.goal);
                        field.current?.focus();
                      }}
                    >
                      <Button.Icon icon={SuggestIcon} />
                      <Button.TruncatedText>{item.text}</Button.TruncatedText>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
