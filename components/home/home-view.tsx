"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import Link from "next/link";
import type { IconSvgElement } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowUp02Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CloudUploadIcon,
  File01Icon,
  InformationCircleIcon,
  Linkedin01Icon,
  Loading03Icon,
  PlayIcon,
  Upload01Icon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { Button, IconButton, Textarea, Tooltip } from "@/components/ws";
import { ChipSelect, FORMAT_OPTIONS, GOAL_OPTIONS, labelOf, TYPE_OPTIONS } from "@/components/run-chips";
import { Hi, hi } from "@/components/hugeicon";
import { AppShell, Crumb } from "@/components/app-shell";
import type { AccountProfile } from "@/components/account-menu";
import { estimateRun, formatCost } from "@/lib/generate/estimate";
import { GOALS } from "@/lib/generate/references";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import { TypeChoice } from "@/components/ask/type-choice";
import { GeneratedCard } from "@/components/generated-card";
import { RefThumb } from "@/components/ref-thumb";
import { applyBuild, beginRun, setEditing, startSession, useCanvasSlots, type CanvasSlot } from "@/lib/generate/canvas-store";
import type { InlineImage } from "@/lib/generate/providers";
import { readChange } from "@/lib/ask/order";
import { ALL_FORMATS, EVERY_SHAPE } from "@/lib/ask/runs";
import { readLines } from "@/lib/generate/read-lines";
import type { BuildEvent } from "@/lib/generate/run";
import { changeOf, hasSource, PICK_A_START, sourceOf, type RunChange } from "@/lib/generate/run-source";
import { storedKit } from "@/lib/generate/stored-kit";
import { STYLE_IMAGE_EDGE, STYLE_IMAGE_LIMIT, type UploadedAd } from "@/lib/generate/style-read";
import { formatById, type VisualStyle } from "@/lib/generate/types";
import type { Brief, BriefAd } from "@/lib/brief/parse";
import { BriefPick } from "@/components/home/brief-pick";

const SendIcon = hi(ArrowUp02Icon);
const RemoveIcon = hi(Cancel01Icon);
const BackIcon = hi(ArrowLeft01Icon);
const UploadIcon = hi(Upload01Icon);
const AddIcon = hi(Add01Icon);

/** Enough for a folder of someone's ads, small enough that the browser keeps every preview in memory. */
const MAX_FILES = 50;
/** Videos can be large; anything past this is skipped with a note instead of stalling the page. */
const MAX_BYTES = 100 * 1024 * 1024;

/** An ad to follow, or a brief: a document whose ads are made with its own words. */
type Attachment = { id: string; file: File; url: string; kind: "image" | "video" | "doc" };
/** A brief comes as a Word file or as text. A PDF is taken too, so that the person is told why it cannot be read. */
const isDoc = (file: File) => /\.(docx|txt|md|markdown|pdf)$/i.test(file.name) || file.type === "application/pdf" || file.type === "text/plain" || file.type === "text/markdown" || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const DOC_TYPES = ".docx,.txt,.md,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,application/pdf";
/** Width over height for each format, so the waiting cards already have the ad's shape. */
const FORMAT_RATIO: Record<string, string> = {
  "meta-1-1": "1 / 1",
  "meta-4-5": "4 / 5",
  "meta-9-16": "9 / 16",
  "li-1-2-1": "1.2 / 1",
  "li-1-1": "1 / 1",
};

const SUGGESTIONS: { text: string; prompt: string; icon: IconSvgElement; brand?: boolean; type: string; goal?: string }[] = [
  { text: "LinkedIn ad with our best customer quote", prompt: "Turn our best customer quote into a LinkedIn ad", icon: Linkedin01Icon, brand: true, type: "4", goal: "demo" },
  { text: "New feature ads styled like my uploads", prompt: "Ads for our new feature, in the style of the ads I uploaded", icon: CloudUploadIcon, type: "10", goal: "launch" },
  { text: "Show time saved in a before-and-after ad", prompt: "A before and after ad that shows the time we save", icon: Clock01Icon, type: "2", goal: "trial" },
  { text: "Invite marketing heads to our next webinar", prompt: "Invite heads of marketing to our next webinar", icon: UserAdd01Icon, type: "10", goal: "event" },
];

function fileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function pick(files: FileList | File[] | null | undefined): File[] {
  return Array.from(files ?? []).filter((file) => file.type.startsWith("image/") || file.type.startsWith("video/") || isDoc(file));
}

function Thumb({ item, onRemove, size = "md" }: { item: Attachment; onRemove?: () => void; size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-ws-16 rounded-ws-container-sm" : "size-[72px] rounded-[8px]";
  return (
    <div className={`group relative ${box} shrink-0 overflow-hidden border border-ws-static-subtle bg-ws-static-background`}>
      {item.kind === "doc" ? (
        <span title={item.file.name} className="flex size-full flex-col items-center justify-center gap-ws-2 px-ws-2 text-ws-static-strong">
          <Hi icon={File01Icon} size={size === "sm" ? 16 : 20} />
          {size === "sm" ? null : <span className="w-full truncate text-center text-[11px] leading-[14px] text-ws-static-subtle">{item.file.name}</span>}
        </span>
      ) : item.kind === "image" ? (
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

/** Three ad cards fanned out (Figma 106:4321): what Home makes, in place of an icon. */
function AdStack() {
  function Card({ className, side }: { className: string; side: "left" | "right" | "front" }) {
    return (
      <div data-side={side} className={`home-stack-card absolute ${className}`}>
        <div className="relative size-full rounded-[8px] bg-black/[0.03]">
          <span className="absolute top-[36px] right-[6px] flex flex-col gap-[4px]">
            <span className="size-[8px] rounded-full bg-black/[0.16]" />
            <span className="size-[8px] rounded-[2px] bg-black/[0.16]" />
            <span className="size-[8px] rounded-full bg-black/[0.16]" />
          </span>
          <span className="absolute right-[6px] bottom-[6px] left-[6px] grid h-[10px] place-items-center rounded-full bg-black/[0.16]">
            <span className="h-[2px] w-[22px] rounded-full bg-white" />
          </span>
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden className="home-stack relative h-[104px] w-[104px]">
      <Card side="left" className="top-[16px] left-[2px] h-[80px] w-[55px] p-[3px] opacity-60" />
      <Card side="right" className="top-[10px] right-[2px] h-[80px] w-[55px] p-[3px] opacity-60" />
      <Card side="front" className="top-0 left-[16px] h-[104px] w-[72px] p-[4px]" />
    </div>
  );
}

function CostHint({ images, videos }: { images: number; videos: number }) {
  const estimate = estimateRun({ images, videos });
  return (
    <Tooltip size="sm" delayDuration={200}>
      <Tooltip.Trigger asChild>
        <button type="button" className="flex items-center gap-ws-3 rounded-ws-control-sm px-ws-3 text-[13px] leading-[20px] font-medium tracking-[-0.26px] text-[#6e6e6e] outline-none focus-visible:underline">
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
type Source = { id: string; company: string; thumb: string; href?: string; why?: string };
type ChatLine =
  | { id: string; from: "you" | "adkin"; text: string }
  | { id: string; from: "step"; text: string; done: boolean }
  | { id: string; from: "sources"; refs: Source[] }
  | { id: string; from: "kit" }
  | { id: string; from: "type"; text: string }
  | { id: string; from: "brief" };

/** A chat line before it has an id; distributes over the union so each kind keeps its own fields. */
type Said = ChatLine extends infer Line ? (Line extends ChatLine ? Omit<Line, "id"> & { id?: string } : never) : never;

type StreamEvent = BuildEvent & { error?: string; references?: Source[] };

/** Shrink an upload to a small JPEG for the style read; the original never leaves the browser. */
async function shrink(file: File): Promise<InlineImage | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, STYLE_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const data = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    return data ? { mime: "image/jpeg", data } : null;
  } catch {
    return null;
  }
}

/** A few uploads spread across the set, so one campaign does not decide the whole style. */
function spread<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, index) => items[Math.floor((index * items.length) / count)]);
}

type UploadRead = { style: Pick<VisualStyle, "kind" | "notes"> | null; ads: UploadedAd[] };

/** The style the uploads share, and how each one is built, so new ads can follow both. */
async function readUploads(files: Attachment[]): Promise<UploadRead | null> {
  const images = (await Promise.all(spread(files.filter((item) => item.kind === "image"), STYLE_IMAGE_LIMIT).map((item) => shrink(item.file)))).filter(
    (item): item is InlineImage => item !== null,
  );
  if (!images.length) return null;
  const response = await fetch("/api/generate/style", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ images }),
  }).catch(() => null);
  if (!response?.ok) return null;
  const payload = (await response.json().catch(() => ({}))) as Partial<UploadRead>;
  return payload.style || payload.ads?.length ? { style: payload.style ?? null, ads: payload.ads ?? [] } : null;
}

type BriefRead = { name: string; brief: Brief };

/** A brief as the server read it, or why it could not be read. */
async function readBrief(file: File): Promise<BriefRead | { error: string }> {
  const form = new FormData();
  form.set("file", file);
  const response = await fetch("/api/generate/brief", { method: "POST", body: form }).catch(() => null);
  const payload = (await response?.json().catch(() => ({}))) as Partial<BriefRead> & { error?: string } | undefined;
  if (!response?.ok || !payload?.brief) return { error: payload?.error || "The brief could not be read just now. Try again." };
  return { name: payload.name ?? file.name, brief: payload.brief };
}

function RunView({ run, onBack }: { run: Sent; onBack: () => void }) {
  // Chosen on Home, or here when the prompt came without one.
  const [type, setType] = useState(run.type);
  const images = run.files.filter((item) => item.kind === "image").length;
  const videos = run.files.filter((item) => item.kind === "video").length;
  const doc = run.files.find((item) => item.kind === "doc") ?? null;
  const [briefRead, setBriefRead] = useState<BriefRead | null>(null);
  const estimate = estimateRun({ images, videos });
  const shapes = run.format === ALL_FORMATS ? EVERY_SHAPE : [run.format];
  const tags = [labelOf(TYPE_OPTIONS, type), labelOf(GOAL_OPTIONS, run.goal), labelOf(FORMAT_OPTIONS, run.format)].filter(Boolean);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [reply, setReply] = useState("");
  const replyField = useRef<HTMLTextAreaElement>(null);
  // One line of reply sits in a pill; a second line turns it into a box.
  const [replyTall, setReplyTall] = useState(false);
  useLayoutEffect(() => {
    const el = replyField.current;
    if (!el) return;
    const style = getComputedStyle(el);
    const line = parseFloat(style.lineHeight) || 20;
    const content = el.scrollHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0);
    setReplyTall(content > line * 1.5);
  }, [reply]);
  const [busy, setBusy] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const slots = useCanvasSlots();
  const started = useRef(false);
  // The uploads are read once per run; a follow-up reuses that instead of paying for the same read again.
  const uploads = useRef<{ read: UploadRead | null } | null>(null);
  const counter = useRef(0);
  const list = useRef<HTMLDivElement>(null);

  const cards = ids.map((id) => slots.find((slot) => slot.id === id)).filter((slot): slot is CanvasSlot => Boolean(slot));

  function say(line: Said) {
    const id = line.id ?? `l-${counter.current++}`;
    setLines((current) => (current.some((item) => item.id === id) ? current.map((item) => (item.id === id ? ({ ...line, id } as ChatLine) : item)) : [...current, { ...line, id } as ChatLine]));
    return id;
  }

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  /** What a reply keeps from the ads on screen: their type, the ads they follow and their layouts. */
  function changing(extra: string): RunChange {
    const made = cards.flatMap((slot) => slot.variant ?? []);
    const how = readChange(extra);
    return (how && changeOf(made, how)) ?? sourceOf(made);
  }

  /** The ads a brief spells out, made as they are: nothing is read, picked or written for them. */
  async function generate(extra: string | null, chosen = type, rows: BriefAd[] | null = null) {
    const change = extra && !rows ? changing(extra) : {};
    const archetypeNo = change.archetypeNo ?? (chosen ? Number(chosen) : undefined);
    const kit = storedKit();
    if (!kit) {
      say({ from: "kit" });
      return;
    }
    setBusy(true);
    const round = counter.current++;
    try {
      if (!uploads.current && !rows) {
        if (images) {
          const step = say({ from: "step", text: `Reading the style and layout of your ${images === 1 ? "ad" : `${images} ads`}`, done: false });
          const read = await readUploads(run.files);
          uploads.current = { read };
          say({ id: step, from: "step", done: true, text: read?.style ? `Style of your ads: ${read.style.notes}` : "Your ads could not be read, so the style comes from your website." });
        } else {
          uploads.current = { read: null };
          say({ from: "step", done: true, text: "Style from your website and brand kit." });
        }
      }
      const read = rows ? null : uploads.current?.read ?? null;
      if (!rows && !hasSource({ archetypeNo, from: change.from, uploads: read?.ads.length })) {
        say({ id: "type", from: "type", text: "What kind of ads should these be?" });
        return;
      }
      // Without ads to follow, the type is built on the library's best ads of that type.
      const follows = Boolean(rows) || Boolean(change.from?.length) || Boolean(read?.ads.length);
      const picking = follows ? null : say({ id: `refs-${round}`, from: "step", text: "Picking reference ads from the library", done: false });
      const formats = shapes.map(formatById);
      // A new brief is a new set in Recents; a change to the last round adds to the same set.
      if (!extra) startSession(run.prompt.trim() || (rows ? briefRead?.brief.title || "Ads from your brief" : "Ads in your brand"));
      const made = beginRun(rows ? rows.length : estimate.variants, formats[0]);
      setIds(made);
      const brief = [run.prompt.trim() || "Ads for our product, in our brand.", extra ? `Change from the last round: ${extra}` : ""].filter(Boolean).join(" ");
      const response = await fetch("/api/generate/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brief,
          kit,
          style: read?.style,
          // The person's own ads lead; a reply to finished ads follows the ads those were built on.
          uploads: change.from?.length || change.direction === "stat" ? undefined : read?.ads,
          formatIds: formats.map((item) => item.id),
          request: { goal: run.goal || undefined, archetypeNo },
          from: change.from,
          layouts: change.layouts,
          messages: change.messages,
          direction: change.direction,
          rows: rows ?? undefined,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "Could not generate.");
      }
      let building: string | null = null;
      let picked = false;
      const ready = new Set<number>();
      const placeholder = new Set<number>();
      await readLines(response, (raw) => {
        const event = JSON.parse(raw) as StreamEvent;
        if (event.error) throw new Error(event.error);
        if (event.references?.length) {
          if (!picking) return;
          picked = true;
          say({ id: picking, from: "step", done: true, text: `Picked ${event.references.length} proven ads from the library to build on` });
          say({ from: "sources", refs: event.references });
          return;
        }
        if (!event.phase || !made[event.index]) return;
        applyBuild(made[event.index], event);
        if (!building) {
          if (picking && !picked) say({ id: picking, from: "step", done: true, text: "Picked the closest ads from the library to build on" });
          building = say({ from: "step", done: false, text: `Building ${made.length} ads` });
        }
        if (event.phase === "done") ready.add(event.index);
        if (event.phase === "done" && event.variant?.providers.copy === "mock") placeholder.add(event.index);
        say({ id: building, from: "step", done: false, text: ready.size ? `${ready.size} of ${made.length} ads ready` : `Building ${made.length} ads · ${event.status}` });
      });
      if (building) say({ id: building, from: "step", done: true, text: ready.size ? `${ready.size} of ${made.length} ads ready` : "The ads did not finish." });
      // Say it when no copy model answered: these cards then carry lines from the brand kit, not words written for this prompt.
      const copyMissing = ready.size > 0 && placeholder.size === ready.size;
      say({ from: "adkin", text: !ready.size ? "Nothing came back this time. Send it again in a moment." : copyMissing ? "The copy model did not answer, so these use lines from your brand kit. The layouts are real; send it again once the model is back." : "Here they are. Reply to change something, and I will make a new round." });
    } catch (caught) {
      say({ from: "adkin", text: caught instanceof Error ? caught.message : "Could not generate." });
    } finally {
      setBusy(false);
    }
  }

  function choose(archetypeNo: number) {
    setType(String(archetypeNo));
    setLines((current) => current.filter((line) => line.from !== "type"));
    say({ from: "you", text: ARCHETYPE_FULL[archetypeNo] });
    void generate(null, String(archetypeNo));
  }

  /** A brief is read first, and the person says which of its ads to make. */
  async function openBrief(file: File) {
    setBusy(true);
    const step = say({ from: "step", text: "Reading your brief", done: false });
    const read = await readBrief(file);
    setBusy(false);
    if ("error" in read) {
      say({ id: step, from: "step", done: true, text: "The brief could not be read." });
      say({ from: "adkin", text: read.error });
      return;
    }
    setBriefRead(read);
    const groups = read.brief.personas.length;
    say({ id: step, from: "step", done: true, text: `Read your brief: ${read.brief.ads.length} ${read.brief.ads.length === 1 ? "ad" : "ads"}${groups > 1 ? ` for ${groups} audiences` : ""}` });
    say({ id: "brief", from: "brief" });
  }

  function makeRows(rows: BriefAd[]) {
    say({ from: "you", text: rows.map((row) => row.kind || row.onImage).join(", ") });
    void generate(null, type, rows);
  }

  // Sending from Home is the go-ahead: style, references and generation all run without another question.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (doc) void openBrief(doc.file);
    else void generate(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function send() {
    const text = reply.trim();
    if (!text || busy) return;
    say({ from: "you", text });
    setReply("");
    void generate(text);
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section aria-label="Chat" className="flex w-full max-w-sm min-w-0 shrink-0 flex-col border-r border-ws-static-subtle">
        <div className="flex items-center gap-ws-5 px-ws-7 pt-ws-7">
          <Button type="button" size="sm" preset="ghost" variant="secondary" onClick={onBack}>
            <Button.Icon icon={BackIcon} />
            New prompt
          </Button>
        </div>
        <div ref={list} className="min-h-0 flex-1 space-y-ws-9 overflow-auto px-ws-9 py-ws-9">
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
          <p className="typography-body-md text-ws-static-base">
            {doc ? "Ads from your brief, with its words as they are. Reading it costs nothing." : `${estimate.variants} ads in your brand, about ${formatCost(estimate.total)}.`}
          </p>
          {lines.map((line) => {
            if (line.from === "step") {
              return (
                <p key={line.id} className="flex items-start gap-ws-5 typography-body-md text-ws-static-subtle">
                  <span className={`mt-ws-1 shrink-0 ${line.done ? "text-ws-static-strong" : "animate-pulse"}`}>
                    <Hi icon={line.done ? CheckmarkCircle02Icon : Loading03Icon} size={16} />
                  </span>
                  <span className={line.done ? "text-ws-static-base" : undefined}>{line.text}</span>
                </p>
              );
            }
            if (line.from === "sources") {
              return (
                <div key={line.id} className="flex flex-wrap gap-ws-3 pl-ws-12">
                  {line.refs.map((ref) => (
                    <Tooltip key={ref.id} size="sm" delayDuration={200}>
                      <Tooltip.Trigger asChild>
                        <Link href={ref.href ?? `/ads/${encodeURIComponent(ref.id)}`} className="block overflow-hidden rounded-ws-container-sm border border-ws-static-subtle outline-none focus-visible:border-ws-static-strong">
                          <RefThumb src={ref.thumb} company={ref.company} className="size-ws-16 object-cover" />
                        </Link>
                      </Tooltip.Trigger>
                      <Tooltip.Content side="top">
                        <Tooltip.Label>{ref.why ? `${ref.company} · ${ref.why}` : ref.company}</Tooltip.Label>
                      </Tooltip.Content>
                    </Tooltip>
                  ))}
                </div>
              );
            }
            if (line.from === "type") {
              return (
                <div key={line.id} className="space-y-ws-5">
                  <p className="typography-body-md text-ws-static-base">{line.text}</p>
                  <TypeChoice onChoose={choose} />
                </div>
              );
            }
            if (line.from === "brief") {
              return briefRead ? <BriefPick key={line.id} name={briefRead.name} brief={briefRead.brief} busy={busy} onMake={makeRows} /> : null;
            }
            if (line.from === "kit") {
              return (
                <div key={line.id} className="space-y-ws-5">
                  <p className="typography-body-md text-ws-static-base">I need your brand first: your website, logo and colours. It takes a minute, then send this again.</p>
                  <Button asChild size="sm" preset="border" variant="secondary">
                    <Link href="/onboarding">Set up your brand</Link>
                  </Button>
                </div>
              );
            }
            return line.from === "adkin" ? (
              <p key={line.id} className="typography-body-md text-ws-static-base">{line.text}</p>
            ) : (
              <p key={line.id} className="ml-auto w-fit max-w-full rounded-ws-container-md bg-ws-static-background p-ws-7 typography-body-md whitespace-pre-wrap text-ws-static-strong">
                {line.text}
              </p>
            );
          })}
        </div>
        <div className="p-ws-7">
          <div className={`flex gap-ws-3 border border-ws-static-base bg-ws-static-container p-ws-3 transition-[border-radius] duration-150 motion-reduce:transition-none ${replyTall ? "items-end rounded-ws-container-md" : "items-center rounded-ws-control-full pl-ws-5"}`}>
            <Textarea
              ref={replyField}
              aria-label="Reply"
              value={reply}
              rows={1}
              resize="none"
              size="sm"
              placeholder={busy ? "Working on it…" : "Reply, or say make it bolder"}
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
            <IconButton type="button" icon={SendIcon} aria-label="Send" size="sm" preset="filled" variant="primary" className="rounded-ws-control-full" disabled={!reply.trim() || busy} onClick={send} />
          </div>
        </div>
      </section>
      <section aria-label="Ads" aria-busy={busy} className="min-w-0 flex-1 overflow-auto p-ws-12">
        <div className="mx-auto grid max-w-2xl grid-cols-2 gap-ws-9">
          {cards.length
            ? cards.map((slot) => <GeneratedCard key={slot.id} slot={slot} onOpen={() => setEditing(slot.id)} />)
            : Array.from({ length: estimate.variants }, (_, index) => (
                <div key={index} className="space-y-ws-5">
                  <div className="w-full animate-pulse rounded-ws-container-md bg-ws-static-background" style={{ aspectRatio: FORMAT_RATIO[shapes[0]] ?? "1 / 1" }} />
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
    return { images, videos: files.filter((item) => item.kind === "video").length, docs: files.filter((item) => item.kind === "doc").length };
  }, [files]);

  function add(incoming: File[]) {
    if (!incoming.length) return;
    setFiles((before) => {
      // One brief at a time: a new one takes the place of the one before.
      const brief = incoming.findLast(isDoc);
      const current = brief ? before.filter((item) => item.kind !== "doc") : before;
      const seen = new Set(current.map((item) => fileKey(item.file)));
      const room = MAX_FILES - current.length;
      let tooBig = 0;
      let skipped = 0;
      const next: Attachment[] = [];
      for (const file of incoming) {
        if (isDoc(file) && file !== brief) continue;
        if (seen.has(fileKey(file))) continue;
        if (file.size > MAX_BYTES) { tooBig += 1; continue; }
        if (next.length >= room) { skipped += 1; continue; }
        seen.add(fileKey(file));
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        next.push({ id: `${fileKey(file)}:${Math.random().toString(36).slice(2)}`, file, url, kind: isDoc(file) ? "doc" : file.type.startsWith("video/") ? "video" : "image" });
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
    // An uploaded ad gives the new ones their layout, and a brief says what each ad is; without either the type has to.
    if (!type && !counts.images && !counts.docs) {
      setNote(PICK_A_START);
      return;
    }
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
    <AppShell active="home" crumb={<Crumb items={run ? [{ label: "Home", onClick: () => setRun(null) }, "New ads"] : ["Home"]} />} admin={admin} pending={pending} clerk={clerk} profile={profile} scroll={!run}>
      {run ? (
        <RunView run={run} onBack={() => setRun(null)} />
      ) : (
        <div className="relative flex min-h-full flex-col items-center overflow-hidden px-ws-9 pt-[80px] pb-ws-14">
          <div className="flex w-full max-w-[720px] flex-col items-center">
            <AdStack />
            <h1 className="font-heading mt-ws-9 text-center text-[40px] leading-[48px] font-medium tracking-[-0.8px] text-ws-static-strong">What ads should we make?</h1>
            <p className="mt-ws-7 text-center text-[14px] leading-[20px] font-medium tracking-[-0.28px] text-[#6e6e6e]">
              Pick an ad type, or drop in ads you like. Adkin makes four in your brand.
            </p>

            <div className="relative mt-[80px] w-full">
              <div aria-hidden className="home-glow" />
              <div aria-hidden className="home-dots" />
              <input
                ref={picker}
                type="file"
                multiple
                accept={`image/*,video/*,${DOC_TYPES}`}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => { add(pick(event.target.files)); event.target.value = ""; }}
              />
              <div
                data-dragging={dragging ? "" : undefined}
                className="home-composer relative"
                onDragEnter={onDrag}
                onDragOver={onDrag}
                onDragLeave={onDrag}
                onDrop={onDrop}
              >
                {dragging ? (
                  <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[24px] bg-ws-static-container">
                    <span className="flex items-center gap-ws-5 typography-label-md text-ws-static-strong">
                      <Hi icon={Upload01Icon} size={16} />
                      Drop ads you like or a brief
                    </span>
                  </div>
                ) : null}

                {files.length ? (
                  <div className="px-[16px] pt-[16px]">
                    <div className="scroll-hide flex gap-[8px] overflow-x-auto">
                      {files.map((item) => <Thumb key={item.id} item={item} onRemove={() => remove(item.id)} />)}
                    </div>
                    <div className="mt-[8px] flex items-center gap-ws-7 text-[13px] leading-[18px] font-medium tracking-[-0.26px] text-[#6e6e6e]">
                      <span>{files.length} of {MAX_FILES} files</span>
                      <button type="button" className="underline-offset-4 outline-none hover:underline focus-visible:underline" onClick={clear}>
                        Remove all
                      </button>
                    </div>
                  </div>
                ) : null}
                {note ? <p role="status" className={`px-[16px] typography-caption-md text-ws-static-subtle ${files.length ? "pt-ws-3" : "pt-[14px]"}`}>{note}</p> : null}

                <div className="px-[16px] pt-[14px] pb-[12px]">
                  <Textarea
                    ref={field}
                    aria-label="Describe the ads"
                    value={draft}
                    rows={3}
                    resize="none"
                    size="md"
                    placeholder="Describe the ad you want, or drop in ads you like or a brief"
                    className="composer-bare home-field min-h-0 w-full"
                    contentClassName="px-ws-0"
                    onChange={(event) => setDraft(event.target.value)}
                    onPaste={onPaste}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        submit();
                      }
                    }}
                  />
                </div>

                <div className="flex items-center gap-ws-3 px-[16px] pb-[16px]">
                  <Tooltip size="sm" delayDuration={300}>
                    <Tooltip.Trigger asChild>
                      <IconButton type="button" icon={AddIcon} aria-label="Add ads you like or a brief" size="sm" preset="border" variant="secondary" className="home-plus" onClick={() => picker.current?.click()} />
                    </Tooltip.Trigger>
                    <Tooltip.Content side="bottom">
                      <Tooltip.Label>Add ads you like, or a brief as a Word file</Tooltip.Label>
                    </Tooltip.Content>
                  </Tooltip>
                  {/* On a phone the three choices scroll sideways instead of shrinking to one letter. */}
                  <div className="scroll-hide flex min-w-0 flex-1 items-center gap-ws-3 max-sm:overflow-x-auto max-sm:[&>*]:shrink-0 sm:justify-end">
                    <ChipSelect label="Ad type" options={TYPE_OPTIONS} value={type} onChange={(value) => { setType(value); setNote(null); }} />
                    <ChipSelect label="Goal" options={GOAL_OPTIONS} value={goal} onChange={setGoal} />
                    <ChipSelect label="Format" options={FORMAT_OPTIONS} value={format} onChange={setFormat} />
                  </div>
                  <button type="button" aria-label="Generate" className="home-send ml-ws-5" disabled={!ready} onClick={submit}>
                    <Hi icon={ArrowUp02Icon} size={20} />
                  </button>
                </div>
              </div>
              <div className="relative mt-[11px] flex justify-end">
                <CostHint images={counts.images} videos={counts.videos} />
              </div>
            </div>

            <div className="relative mt-[57px] w-full">
              <p className="text-center text-[14px] leading-[20px] font-medium tracking-[-0.28px] text-ws-static-strong">Not sure where to start? Try one of these:</p>
              <ul className="mt-ws-9 grid grid-cols-2 gap-ws-5">
                {SUGGESTIONS.map((item) => (
                  <li key={item.text}>
                    <button
                      type="button"
                      className="home-idea"
                      onClick={() => {
                        setDraft(item.prompt);
                        setType(item.type);
                        setNote(null);
                        if (item.goal) setGoal(item.goal);
                        field.current?.focus();
                      }}
                    >
                      <span className={item.brand ? "text-[#0a66c2]" : "text-ws-static-strong"}><Hi icon={item.icon} size={20} /></span>
                      <span>{item.text}</span>
                    </button>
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
