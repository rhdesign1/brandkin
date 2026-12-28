"use client";

import { createContext, useContext, useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type ReactNode } from "react";
import {
  Button,
  Card,
  Chip,
  FileItem,
  FormField,
  IconButton,
  InlineAlert,
  LinkButton,
  SegmentedControl,
  TextInput,
  Textarea,
  Tile,
} from "@wideset/react";
import {
  Add01Icon,
  AiChat02Icon,
  ArrowLeft02Icon,
  MoreHorizontalCircle01Icon,
  Mail01Icon,
  Mic01Icon,
  News01Icon,
  Search01Icon,
  ThumbsUpIcon,
  TickDouble02Icon,
  UserMultiple02Icon,
  Layers01Icon,
  Briefcase01Icon,
  Building03Icon,
  Calendar03Icon,
  Cancel01Icon,
  CheckmarkBadge01Icon,
  Delete02Icon,
  Image02Icon,
  JusticeScale01Icon,
  TaskDone01Icon,
  Megaphone01Icon,
  Money03Icon,
  Presentation01Icon,
  Rocket01Icon,
  UserAdd01Icon,
  UserGroupIcon,
  Tick02Icon,
  PlayIcon,
  Upload04Icon,
} from "@hugeicons/core-free-icons";
import { fontMime } from "@/lib/generate/font-files";
import { Hi, hi } from "@/components/hugeicon";
import { BothMarks, LinkedInMark, MetaMark } from "@/components/brand-marks";
import {
  AD_GOALS,
  type AdGoal,
  type BrandAsset,
  type BrandAssetKind,
  type BrandKit,
  type BusinessProfile,
  type Competitor,
  type Platform,
  type SellsTo,
} from "@/lib/generate/types";

const GOAL_ICONS: Record<AdGoal, ReturnType<typeof hi>> = {
  leads: hi(UserAdd01Icon),
  demos: hi(Calendar03Icon),
  signups: hi(Rocket01Icon),
  sales: hi(Money03Icon),
  awareness: hi(Megaphone01Icon),
  events: hi(Presentation01Icon),
  hiring: hi(Briefcase01Icon),
};
const CompanyIcon = hi(Building03Icon);
const PeopleIcon = hi(UserGroupIcon);
const BothIcon = hi(Layers01Icon);

/* Tiles as Figma 31:78 and 31:197 draw them: white, tile corners, 14px sides. The edges, quiet or black when picked, are in globals.css. */
const TILE_BASE = "min-h-0 rounded-ws-tile radix-state-checked:bg-ws-static-container radix-state-checked:outline-0";
const TILE = `${TILE_BASE} px-ws-9!`;
const TILE_TITLE = "[&_[data-slot=tile-title]]:text-[15px] [&_[data-slot=tile-title]]:leading-[20px] [&_[data-slot=tile-title]]:font-ws-medium [&_[data-slot=tile-title]]:tracking-[-0.15px]";
const GRID_TILE = `${TILE} h-ws-19 py-0 gap-ws-6 [&_[data-slot=tile-icon]]:size-[18px] [&_[data-slot=tile-icon]>svg]:size-[18px] ${TILE_TITLE}`;
/** Figma 13 (a step larger): a 64px competitor row on the subtle stroke whether it is ticked or not; the tick says it. */
const COMPETITOR_TILE = [
  TILE,
  "h-ws-20 py-0 gap-ws-7 [&_[data-slot=tile-body]]:items-center [&_[data-slot=tile-body]]:gap-ws-7",
  "onboarding-competitor",
  TILE_TITLE,
  "[&_[data-slot=tile-description]]:text-ws-300 [&_[data-slot=tile-description]]:leading-ws-400",
].join(" ");
/** Figma 06/07: 16px icon, 12px to the text, title 14/20 medium over a 13/18 line, 2px apart. The ring is drawn inside, so a 1px edge is added to the padding. */
const ROW_TILE = [
  TILE_BASE,
  "py-[calc(var(--spacing-ws-9)_+_var(--spacing-ws-1))] pr-ws-9! pl-[calc(var(--spacing-ws-9)_+_var(--spacing-ws-1))]! gap-ws-7",
  "[&_[data-slot=tile-body]]:items-center [&_[data-slot=tile-body]]:gap-ws-7 [&_[data-slot=tile-body]>div]:gap-ws-2",
  "[&_[data-slot=tile-icon]]:size-[18px] [&_[data-slot=tile-icon]>svg]:size-[18px]",
  TILE_TITLE,
  "[&_[data-slot=tile-description]]:text-ws-325 [&_[data-slot=tile-description]]:leading-ws-450",
].join(" ");
/** Platform tiles carry the platforms' own logos, a little larger than an outline icon. */
const LOGO_TILE = "[&_[data-slot=tile-icon]]:size-[24px]! [&_[data-slot=tile-icon]>svg]:size-[22px]!";
const AddIcon = hi(Add01Icon);
const RemoveIcon = hi(Delete02Icon);
const CloseIcon = hi(Cancel01Icon);

export type ReadingState = { host: string; stage: string; busy: boolean; ready: boolean; error: string | null };

/** The page's heading block: left aligned over the narrow column, like every split step. */
/**
 * Lets a page show a step's heading somewhere else than over the step. The new setup sets it above its card; with
 * nothing provided, which is the setup in use, the heading stands where it always did.
 */
export const HeadingOut = createContext<((heading: { title: string; body?: string }) => void) | null>(null);

export function Heading({ title, body }: { title: string; body?: string }) {
  const out = useContext(HeadingOut);
  useEffect(() => { out?.({ title, body }); }, [out, title, body]);
  if (out) return null;
  return (
    <div className="flex flex-col">
      <h1 className="font-heading text-[28px] leading-[34px] font-medium tracking-[-0.02em]">{title}</h1>
      {body ? <p className="typography-body-md mt-ws-5 text-ws-static-subtle">{body}</p> : null}
    </div>
  );
}

const BackIcon = hi(ArrowLeft02Icon);

/** Back as a round icon, the step's one action filling the rest of the row. */
export function Footer({ onBack, onNext, nextLabel, nextDisabled, aside, roomy = false }: { onBack?: () => void; onNext: () => void; nextLabel: string; nextDisabled?: boolean; aside?: ReactNode; roomy?: boolean }) {
  return (
    <div className={roomy ? "mt-ws-14" : "mt-[28px]"}>
      <div className="flex items-center gap-ws-7">
        {onBack ? <IconButton type="button" icon={BackIcon} aria-label="Back" preset="border" variant="secondary" size="lg" className="rounded-ws-control-full" onClick={onBack} /> : null}
        <Button type="button" size="lg" className="flex-1 rounded-ws-control-full" onClick={onNext} disabled={nextDisabled}>{nextLabel}</Button>
      </div>
      {aside ? <div className="mt-ws-7 text-center">{aside}</div> : null}
    </div>
  );
}

/** A tile's own tick (or dot for one-of-many), drawn from the tile's checked state. */
function Check({ radio = false }: { radio?: boolean }) {
  return (
    <span aria-hidden="true" className="onboarding-check" data-kind={radio ? "radio" : "checkbox"}>
      {radio ? <span className="size-[6px] rounded-full bg-current" /> : <TickIcon className="size-3" />}
    </span>
  );
}
const TickIcon = hi(Tick02Icon);

type Choice = { value: string; title: string; description?: string; icon?: (props: { className?: string }) => React.ReactNode };

export const PLATFORM_CHOICES: Choice[] = [
  { value: "LinkedIn", title: "LinkedIn", description: "Sponsored content", icon: LinkedInMark },
  { value: "Meta", title: "Meta", description: "Facebook and Instagram", icon: MetaMark },
  { value: "both", title: "Both", description: "LinkedIn and Meta", icon: BothMarks },
];

export const SELLS_CHOICES: Choice[] = [
  { value: "b2b", title: "Companies", description: "B2B", icon: CompanyIcon },
  { value: "b2c", title: "People", description: "B2C", icon: PeopleIcon },
  { value: "both", title: "Both", description: "B2B and B2C", icon: BothIcon },
];

/** The short questions asked while the site is read. One screen each. */
export const QUESTION_COUNT = 3;

export const GOAL_CHOICES: Choice[] = AD_GOALS.map((goal) => ({ value: goal.id, title: goal.label, icon: GOAL_ICONS[goal.id] }));

function questionOf(index: number, business: BusinessProfile): { title: string; body: string; choices: Choice[]; value: string; pick: (value: string) => BusinessProfile } {
  if (index === 1) {
    const both = business.platforms.length === 2;
    return {
      title: "Where do you run ads?",
      body: "Sizes and copy length follow from it.",
      choices: PLATFORM_CHOICES,
      value: both ? "both" : business.platforms[0] ?? "",
      pick: (value) => ({ ...business, platforms: value === "both" ? ["LinkedIn", "Meta"] : [value as Platform] }),
    };
  }
  return {
    title: "Who do you sell to?",
    body: "Changes how the ads talk.",
    choices: SELLS_CHOICES,
    value: business.sellsTo ?? "",
    pick: (value) => ({ ...business, sellsTo: value as SellsTo }),
  };
}

/** Step: one question per screen, asked while the site is read. Goals take several picks, the others one. Number keys pick too. */
export function AboutStep({ business, index, onChange, onIndex, onBack, onDone }: {
  business: BusinessProfile;
  index: number;
  onChange: (next: BusinessProfile) => void;
  onIndex: (index: number) => void;
  onBack: () => void;
  onDone: () => void;
}) {
  const multi = index === 0;
  const question = multi
    ? { title: "What should the ads do?", body: "Every ad is written for this.", choices: GOAL_CHOICES, value: "", pick: (value: string) => business }
    : questionOf(index, business);
  const answered = multi ? business.goals.length > 0 : Boolean(question.value);
  const pick = useRef<(value: string) => void>(() => undefined);
  const advance = useRef<() => void>(() => undefined);

  function toggleGoal(goal: AdGoal) {
    const goals = business.goals.includes(goal) ? business.goals.filter((item) => item !== goal) : [...business.goals, goal];
    onChange({ ...business, goals });
  }
  pick.current = (value: string) => (multi ? toggleGoal(value as AdGoal) : onChange(question.pick(value)));
  advance.current = () => {
    if (!answered) return;
    if (index + 1 < QUESTION_COUNT) onIndex(index + 1);
    else onDone();
  };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        advance.current();
        return;
      }
      const number = Number.parseInt(event.key, 10);
      const choice = Number.isFinite(number) ? question.choices[number - 1] : undefined;
      if (!choice) return;
      event.preventDefault();
      pick.current(choice.value);
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [question.choices]);

  return (
    <div key={index} className="onboarding-step flex flex-col">
      <Heading title={question.title} body={question.body} />
      <p className="mt-[28px] text-[13px] leading-[18px] font-medium">{multi ? "Select all that apply" : "Select one"}</p>
      {multi ? (
        <div role="group" aria-label={question.title} className="mt-[10px] grid grid-cols-2 gap-ws-5">
          {question.choices.map((choice) => (
            <Tile.Checkbox
              key={choice.value}
              icon={choice.icon}
              title={choice.title}
              className={GRID_TILE}
              checked={business.goals.includes(choice.value as AdGoal)}
              onCheckedChange={() => toggleGoal(choice.value as AdGoal)}
            >
              <Check />
            </Tile.Checkbox>
          ))}
        </div>
      ) : (
        <Tile.RadioGroup aria-label={question.title} className="mt-[10px] grid gap-ws-5" value={question.value} onValueChange={(value) => pick.current(value)}>
          {question.choices.map((choice) => (
            <Tile.Radio key={choice.value} value={choice.value} icon={choice.icon} title={choice.title} description={choice.description} className={question.choices === PLATFORM_CHOICES ? `${ROW_TILE} ${LOGO_TILE}` : ROW_TILE}>
              <Check radio />
            </Tile.Radio>
          ))}
        </Tile.RadioGroup>
      )}
      <Footer onBack={() => (index > 0 ? onIndex(index - 1) : onBack())} onNext={() => advance.current()} nextLabel="Continue" nextDisabled={!answered} roomy={!multi} />
    </div>
  );
}

/** Where people can say they heard of Adkin. */
export const HEARD_CHOICES: { label: string; icon: ReturnType<typeof hi> }[] = [
  { label: "Search engine", icon: hi(Search01Icon) },
  { label: "Friend or colleague", icon: hi(UserMultiple02Icon) },
  { label: "Social media", icon: hi(ThumbsUpIcon) },
  { label: "AI assistant", icon: hi(AiChat02Icon) },
  { label: "Blog or newsletter", icon: hi(News01Icon) },
  { label: "An email I received", icon: hi(Mail01Icon) },
  { label: "Podcast or video", icon: hi(Mic01Icon) },
  { label: "Somewhere else", icon: hi(MoreHorizontalCircle01Icon) },
];

/** Step: one question for us, not for the ads: where the person heard of Adkin. One tap, and it can be skipped. */
export function HeardStep({ value, onChange, onBack, onNext }: { value: string; onChange: (value: string) => void; onBack: () => void; onNext: () => void }) {
  return (
    <div className="onboarding-step flex flex-col">
      <Heading title="Last thing: how did you hear about us?" body="One tap. It helps us find more people like you." />
      <Tile.RadioGroup aria-label="How did you hear about us?" className="mt-[28px] grid grid-cols-2 gap-ws-5" value={value} onValueChange={onChange}>
        {HEARD_CHOICES.map((choice) => (
          <Tile.Radio key={choice.label} value={choice.label} icon={choice.icon} title={choice.label} className={`${GRID_TILE} heard-tile`} />
        ))}
      </Tile.RadioGroup>
      <Footer onBack={onBack} onNext={onNext} nextLabel={value ? "Continue" : "Skip"} />
    </div>
  );
}

export function ListEditor<T>({ label, items, empty, render, onAdd, addLabel, onRemove }: {
  label: string;
  items: T[];
  empty: string;
  render: (item: T, index: number) => ReactNode;
  onAdd: () => void;
  addLabel: string;
  onRemove: (index: number) => void;
}) {
  return (
    <section>
      <h3 className="text-[13px] leading-[16px] font-medium text-ws-ink">{label}</h3>
      {items.length === 0 ? <p className="typography-body-md mt-ws-5 text-ws-static-subtle">{empty}</p> : null}
      <div className="mt-ws-5 grid gap-ws-9">
        {items.map((item, index) => (
          <div key={index} className="flex items-start gap-ws-5">
            <div className="grid min-w-0 flex-1 gap-ws-5">{render(item, index)}</div>
            <IconButton icon={RemoveIcon} aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} variant="secondary" preset="ghost" size="sm" className="mt-[2px] text-ws-quiet" onClick={() => onRemove(index)} />
          </div>
        ))}
      </div>
      <div className="mt-ws-7 flex">
        <Button type="button" preset="ghost" variant="secondary" size="xs" className="panel-add" onClick={onAdd}>
          <Button.Icon icon={AddIcon} />
          {addLabel}
        </Button>
      </div>
    </section>
  );
}

export function TextBlock({ id, label, helper, value, onChange, rows = 2 }: { id: string; label: string; helper?: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <FormField label={label} htmlFor={id} helperText={helper} className="mt-ws-12">
      <Textarea id={id} value={value} rows={rows} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

type Upload = { id: string; kind: BrandAssetKind; name: string; mime: string; size: number; state: "uploading" | "error"; error?: string };

export function assetUrl(key: string): string {
  return `/api/brand/assets/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export function sizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function uploadOne(file: File, kind: BrandAssetKind): Promise<BrandAsset> {
  const mime = (kind === "font" ? fontMime(file.name) : file.type) || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
  const sign = await fetch("/api/brand/assets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, mime, size: file.size }),
  });
  const signed = (await sign.json().catch(() => ({}))) as { key?: string; uploadUrl?: string; error?: string };
  if (!sign.ok || !signed.key || !signed.uploadUrl) throw new Error(signed.error || "The upload did not start.");
  const form = new FormData();
  form.append("cacheControl", "3600");
  form.append("", file);
  const put = await fetch(signed.uploadUrl, { method: "PUT", body: form, headers: { "x-upsert": "true" } });
  if (!put.ok) throw new Error("The upload failed. Try again.");
  return { key: signed.key, kind, name: file.name.slice(0, 140), mime, size: file.size, addedAt: new Date().toISOString() };
}

const ACCEPT = "application/pdf,image/png,image/jpeg,image/webp,image/gif,image/svg+xml,video/mp4,video/quicktime,video/webm";

/** One drop for every file: a PDF is the brand manual, a video is an ad, an image starts as an ad and can be retagged. */
export function kindOf(file: File): BrandAssetKind {
  const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
  if (mime === "application/pdf") return "manual";
  if (mime === "image/svg+xml") return "customer-logo";
  return "ad";
}

/** Step: files and rules the site cannot give us. All optional. */
export function AssetsStep({ kit, onChange, onBack, onNext }: { kit: BrandKit; onChange: (update: (kit: BrandKit) => BrandKit) => void; onBack: () => void; onNext: () => void }) {
  const business = kit.business;
  const [mode, setMode] = useState<"files" | "link">("files");
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [manualState, setManualState] = useState<"idle" | "reading" | "error">("idle");
  const [manualError, setManualError] = useState<string | null>(null);

  async function readManual(asset: BrandAsset) {
    setManualState("reading");
    setManualError(null);
    try {
      const response = await fetch("/api/brand/assets/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: asset.key, name: asset.name }),
      });
      const payload = (await response.json().catch(() => ({}))) as { manual?: BusinessProfile["manual"]; error?: string };
      if (!payload.manual) throw new Error(payload.error || "The manual could not be read.");
      onChange((current) => ({ ...current, business: { ...current.business, manual: payload.manual ?? null } }));
      setManualState("idle");
    } catch (caught) {
      setManualState("error");
      setManualError(caught instanceof Error ? caught.message : "The manual could not be read.");
    }
  }

  async function addFiles(files: File[]) {
    for (const file of files) {
      const kind = kindOf(file);
      const id = `${kind}-${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`;
      setUploads((current) => [...current, { id, kind, name: file.name, mime: file.type, size: file.size, state: "uploading" }]);
      try {
        const asset = await uploadOne(file, kind);
        setUploads((current) => current.filter((item) => item.id !== id));
        onChange((current) => ({ ...current, business: { ...current.business, assets: [...current.business.assets.filter((item) => kind !== "manual" || item.kind !== "manual"), asset] } }));
        if (kind === "manual") void readManual(asset);
      } catch (caught) {
        setUploads((current) => current.map((item) => (item.id === id ? { ...item, state: "error", error: caught instanceof Error ? caught.message : "Upload failed." } : item)));
      }
    }
  }

  function remove(key: string) {
    onChange((current) => ({
      ...current,
      business: {
        ...current.business,
        assets: current.business.assets.filter((item) => item.key !== key),
        manual: current.business.manual?.key === key ? null : current.business.manual,
      },
    }));
  }

  function setLinks(adLinks: string[]) {
    onChange((current) => ({ ...current, business: { ...current.business, adLinks } }));
  }

  function addLink() {
    const raw = link.trim();
    const value = /^https?:\/\//i.test(raw) ? raw.replace(/^http:/i, "https:") : `https://${raw}`;
    try {
      const url = new URL(value);
      if (!url.hostname.includes(".")) throw new Error("no host");
    } catch {
      setLinkError("That doesn't look like a link.");
      return;
    }
    if (!business.adLinks.includes(value)) setLinks([...business.adLinks, value].slice(0, 12));
    setLink("");
  }

  function drop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length) void addFiles(files);
  }

  const manual = business.manual;
  const busy = uploads.some((item) => item.state === "uploading") || manualState === "reading";
  const [managing, setManaging] = useState(false);
  const given = business.assets.length > 0 || business.adLinks.length > 0 || business.notes.trim().length > 0;
  const media = business.assets.filter((asset) => asset.mime.startsWith("image/") || asset.mime.startsWith("video/"));
  const videos = media.filter((asset) => asset.mime.startsWith("video/")).length;
  const pdfs = business.assets.filter((asset) => asset.mime === "application/pdf").length;
  const count = business.assets.length;
  const pending = uploads.filter((item) => item.state === "uploading").length;
  const failedUploads = uploads.filter((item) => item.state === "error");
  const browse = () => (document.getElementById("brand-files") as HTMLInputElement | null)?.click();
  const fileInput = {
    id: "brand-files",
    accept: ACCEPT,
    multiple: true,
    "aria-label": "Add brand files",
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (files.length) void addFiles(files);
    },
  };
  const zone = {
    onDragOver: (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: drop,
  };
  return (
    <div className="flex flex-col">
      <Heading title="Add the ads you run now" body="Optional. Adkin learns what already works for you, and new ads stay consistent with it." />
      <SegmentedControl className="mt-ws-12 self-start" size="sm" aria-label="Upload files or paste a link" value={mode} onValueChange={(value) => setMode(value === "link" ? "link" : "files")}>
        <SegmentedControl.Item value="files">Upload</SegmentedControl.Item>
        <SegmentedControl.Item value="link">Paste a link</SegmentedControl.Item>
      </SegmentedControl>
      {mode === "files" ? (
        <>
          <input type="file" className="sr-only" {...fileInput} />
          {count || pending ? (
            <div className="mt-ws-9 rounded-[12px] border border-ws-static-subtle p-ws-9" {...zone}>
              <div className="flex items-center gap-ws-7">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] leading-[20px] font-medium">{count ? (count === 1 ? "1 ad added" : `${count} ads added`) : `Uploading ${pending === 1 ? "1 file" : `${pending} files`}`}</p>
                  <p className="typography-body-md text-ws-static-subtle">{[`${media.length - videos} ${media.length - videos === 1 ? "image" : "images"}`, `${videos} ${videos === 1 ? "video" : "videos"}`, `${pdfs} ${pdfs === 1 ? "PDF" : "PDFs"}`].join(" · ")}</p>
                </div>
                {count ? <LinkButton asChild underlined className="text-[14px] leading-[20px] font-medium"><button type="button" onClick={() => setManaging((value) => !value)}>{managing ? "Done" : "Manage"}</button></LinkButton> : null}
              </div>
              {managing ? (
                <ul className="mt-[14px] grid max-h-[248px] gap-ws-5 overflow-y-auto">
                  {business.assets.map((asset) => (
                    <li key={asset.key}>
                      <FileItem onRemove={() => remove(asset.key)}>
                        {asset.mime.startsWith("image/") ? <FileItem.Thumbnail src={assetUrl(asset.key)} alt="" /> : <FileItem.Thumbnail name={asset.name} mimeType={asset.mime} />}
                        <FileItem.Title>{asset.name}</FileItem.Title>
                        <FileItem.Description>{asset.kind === "manual" ? `Brand manual · ${sizeLabel(asset.size)}` : sizeLabel(asset.size)}</FileItem.Description>
                      </FileItem>
                    </li>
                  ))}
                </ul>
              ) : media.length ? (
                <ul className="mt-[14px] grid grid-cols-6 gap-[6px]">
                  {media.slice(0, media.length > 6 ? 5 : 6).map((asset) => (
                    <li key={asset.key} className="aspect-square overflow-hidden rounded-[6px] bg-ws-static-background">
                      {asset.mime.startsWith("image/")
                        ? <img src={assetUrl(asset.key)} alt={asset.name} className="size-full object-cover" />
                        : <span className="grid size-full place-items-center bg-ws-dynamic-primary-default text-ws-dynamic-on-primary-default"><Hi icon={PlayIcon} size={14} /></span>}
                    </li>
                  ))}
                  {media.length > 6 ? <li className="grid aspect-square place-items-center rounded-[6px] bg-ws-static-background text-[13px] leading-[18px] font-medium text-ws-static-subtle">+{media.length - 5}</li> : null}
                </ul>
              ) : null}
              {pending ? (
                <div className="mt-[14px]" aria-live="polite">
                  <div role="progressbar" aria-label="Uploading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((count / (count + pending)) * 100)} className="h-[4px] overflow-hidden rounded-[2px] bg-ws-static-alpha-base">
                    <div className="h-full bg-ws-dynamic-primary-default transition-[width] duration-300" style={{ width: `${Math.max(4, Math.round((count / (count + pending)) * 100))}%` }} />
                  </div>
                  <div className="mt-[6px] flex justify-between text-[12px] leading-[16px] text-ws-static-subtle">
                    <span>{`Uploading ${count + 1} of ${count + pending}\u2026`}</span>
                    <span className="onboarding-ink-faint">You can continue</span>
                  </div>
                </div>
              ) : null}
              <button type="button" onClick={browse} data-dragging={dragging} className="onboarding-drop mt-[14px] flex h-[44px] w-full items-center justify-center gap-ws-5 rounded-[8px] text-[13px] leading-[18px] font-medium text-ws-static-base">
                <Hi icon={Upload04Icon} size={14} />
                Drop more ads
              </button>
            </div>
          ) : (
            <button type="button" onClick={browse} data-dragging={dragging} {...zone} className="onboarding-drop mt-ws-9 flex h-[200px] w-full flex-col items-center justify-center rounded-[12px] px-ws-12 text-center">
              <Hi icon={Upload04Icon} size={24} />
              <span className="mt-[12px] text-[14px] leading-[20px] font-medium text-ws-static-strong">Drop your current ads</span>
              <span className="mt-[4px] typography-body-md text-ws-static-subtle">PNG, JPG, MP4 or PDF. As many as you have.</span>
            </button>
          )}
          {failedUploads.map((upload) => <InlineAlert key={upload.id} className="mt-ws-5" status="error" persistent message={`${upload.name}: ${upload.error}`} />)}
          <p className="mt-ws-5 typography-body-md text-ws-static-subtle">{count || pending ? "Adkin reads them while you finish. No need to wait." : "Got brand guidelines or legal lines? Drop them here too."}</p>
          {manualState === "reading" ? <p className="typography-body-md mt-ws-5 text-ws-static-subtle" aria-live="polite">Reading the brand manual. This can take half a minute.</p> : null}
          {manualState === "error" && manualError ? <InlineAlert className="mt-ws-7" status="info" persistent message={`${manualError} The file is kept.`} /> : null}
          {manual && business.assets.some((item) => item.key === manual.key) ? <ManualSummary manual={manual} /> : null}
        </>
      ) : (
        <>
          <form className="mt-ws-9 flex gap-ws-5" onSubmit={(event) => { event.preventDefault(); addLink(); }}>
            <TextInput size="lg" className="min-w-0 flex-1" aria-label="Link to your ads" placeholder="https://" value={link} variant={linkError ? "danger" : "primary"} onChange={(event) => { setLink(event.target.value); setLinkError(null); }} />
            <Button type="submit" size="lg" preset="border" variant="secondary" className="rounded-ws-control-full" disabled={!link.trim()}>Add</Button>
          </form>
          <p className={`typography-body-md mt-ws-5 ${linkError ? "text-ws-semantic-negative" : "text-ws-static-subtle"}`} role={linkError ? "alert" : undefined}>{linkError ?? "Meta Ad Library, a LinkedIn page, a Drive folder or a Figma board."}</p>
          {business.adLinks.length ? (
            <ul className="mt-ws-7 grid gap-ws-3">
              {business.adLinks.map((item) => (
                <li key={item} className="typography-body-sm flex h-ws-14 items-center gap-ws-5 rounded-ws-control-md border border-ws-static-subtle pr-ws-3 pl-ws-7">
                  <span className="min-w-0 flex-1 truncate">{item.replace(/^https:\/\//, "")}</span>
                  <IconButton type="button" icon={CloseIcon} aria-label={`Remove ${item}`} size="xs" preset="ghost" variant="secondary" onClick={() => setLinks(business.adLinks.filter((value) => value !== item))} />
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
      {business.notes ? (
        <FormField label="Rules and facts" htmlFor="brand-notes" helperText="Legal lines are used word for word. Everything else guides the copy." className="mt-ws-9">
          <Textarea id="brand-notes" rows={5} placeholder={"Required: \"Terms apply.\"\nWe can say: cuts reporting time in half.\nNever say: cheap, AI-powered."} value={business.notes} onChange={(event) => onChange((current) => ({ ...current, business: { ...current.business, notes: event.target.value.slice(0, 4000) } }))} />
        </FormField>
      ) : null}
      <Footer
        onBack={onBack}
        onNext={onNext}
        nextLabel="Continue"
        aside={given || busy ? null : <LinkButton asChild underlined variant="secondary" className="text-[14px] leading-[20px] font-medium text-ws-static-subtle"><button type="button" onClick={onNext}>I don&apos;t run ads yet</button></LinkButton>}
      />
    </div>
  );
}

export function ManualSummary({ manual }: { manual: NonNullable<BusinessProfile["manual"]> }) {
  return (
    <div className="mt-ws-7 rounded-ws-container-md border border-ws-static-subtle bg-ws-static-container p-ws-9">
      <p className="typography-label-md">What the manual says</p>
      {manual.summary ? <p className="typography-body-sm mt-ws-5">{manual.summary}</p> : null}
      {manual.voice ? <p className="typography-body-md mt-ws-5 text-ws-static-subtle">Voice: {manual.voice}</p> : null}
      {manual.dos.length || manual.donts.length ? (
        <div className="mt-ws-7 grid gap-ws-7 sm:grid-cols-2">
          <RuleList title="Do" items={manual.dos} />
          <RuleList title="Don't" items={manual.donts} />
        </div>
      ) : null}
      {manual.colors.length || manual.fonts.length ? (
        <p className="typography-body-md mt-ws-7 text-ws-static-subtle">{[...manual.colors, ...manual.fonts].join(" · ")}</p>
      ) : null}
    </div>
  );
}

function RuleList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="typography-label-sm text-ws-static-subtle">{title}</p>
      <ul className="typography-body-sm mt-ws-3 grid list-disc gap-ws-3 pl-ws-9">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}

/** A competitor's initial, drawn as the tile's leading icon. One component per letter, made once. */
const INITIALS = new Map<string, ReturnType<typeof hi>>();
function initialIcon(name: string): ReturnType<typeof hi> {
  const letter = (name.trim()[0] || "?").toUpperCase();
  let icon = INITIALS.get(letter);
  if (!icon) {
    const Initial = () => (
      <span aria-hidden="true" className="grid size-[28px] shrink-0 place-items-center rounded-[6px] bg-ws-static-alpha-base text-[12px] leading-[16px] font-medium">{letter}</span>
    );
    Initial.displayName = `Initial${letter}`;
    icon = Initial as unknown as ReturnType<typeof hi>;
    INITIALS.set(letter, icon);
  }
  return icon;
}

/**
 * A competitor's logo as the tile's leading icon, taken by the company's own domain the way the rest of the app shows
 * company logos; its initial where there is no domain or no logo. One component per company, made once.
 */
const LOGOS = new Map<string, ReturnType<typeof hi>>();
function logoIcon(name: string, domain?: string | null): ReturnType<typeof hi> {
  const site = (domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!site) return initialIcon(name);
  const key = `${site} ${name}`;
  let icon = LOGOS.get(key);
  if (!icon) {
    const Initial = initialIcon(name);
    const Logo = () => {
      const [failed, setFailed] = useState(false);
      if (failed) return <Initial />;
      return (
        <span aria-hidden="true" className="grid size-[28px] shrink-0 place-items-center overflow-hidden rounded-[6px] border border-ws-static-subtle bg-ws-static-container">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=64`}
            alt=""
            width={28}
            height={28}
            className="size-full object-cover"
            onError={() => setFailed(true)}
            // The service answers a site it has no logo for with a 16 px globe: the initial says more.
            onLoad={(event) => { if (event.currentTarget.naturalWidth > 0 && event.currentTarget.naturalWidth <= 16) setFailed(true); }}
          />
        </span>
      );
    };
    Logo.displayName = "CompetitorLogo";
    icon = Logo as unknown as ReturnType<typeof hi>;
    LOGOS.set(key, icon);
  }
  return icon;
}

type Suggested = { competitors?: Competitor[]; provider?: string };
/** Suggestions being asked for, by site: a step that is left and come back to waits for the same answer instead of asking again. */
const SUGGESTING = new Map<string, Promise<Suggested>>();
/** `first` asks for the four closest only, which come back fast and can be shown while the whole list is on its way. */
function suggestCompetitors(kit: BrandKit, first = false): Promise<Suggested> {
  const key = `${first ? "first" : "all"} ${kit.website || kit.name}`;
  let asking = SUGGESTING.get(key);
  if (!asking) {
    asking = (async () => {
      const response = await fetch("/api/generate/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kit: { ...kit, logo: undefined, visual: undefined }, first: first || undefined }),
      });
      const payload = (await response.json().catch(() => ({}))) as Suggested & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Suggestions did not load.");
      return payload;
    })();
    SUGGESTING.set(key, asking);
    void asking.catch(() => undefined).finally(() => SUGGESTING.delete(key));
  }
  return asking;
}

const SelectAllIcon = hi(TickDouble02Icon);

/** The way past a step that should not be skipped lightly: a quiet line under the button, as "I don't run ads yet" is. */
export function SkipLink({ onClick }: { onClick: () => void }) {
  return (
    <LinkButton asChild underlined variant="secondary" className="text-[14px] leading-[20px] font-medium text-ws-static-subtle">
      <button type="button" onClick={onClick}>Skip for now</button>
    </LinkButton>
  );
}

/** Step: competitors the model suggests, confirmed or turned down, plus the ones the person adds. */
export function CompetitorsStep({ kit, onChange, onBack, onNext, chips = false }: {
  kit: BrandKit;
  onChange: (update: (kit: BrandKit) => BrandKit) => void;
  onBack: () => void;
  onNext: () => void;
  /**
   * The new setup's way: nothing is picked for the person, a first choice picks them all, the four closest show at
   * once while the rest are found, and the field for one more stands open under the list.
   */
  chips?: boolean;
}) {
  const competitors = kit.business.competitors;
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">(competitors.length ? "done" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current || competitors.length) return;
    asked.current = true;
    setState("loading");
    /** Puts suggestions in, unpicked: those already there keep their place and what the person did with them, new ones follow. */
    const put = (found: Competitor[]) => onChange((current) => {
      const have = new Set(current.business.competitors.map((item) => item.name.toLowerCase()));
      const fresh = found.filter((item) => !have.has(item.name.toLowerCase())).map((item) => ({ ...item, state: "suggested" as const }));
      return fresh.length ? { ...current, business: { ...current.business, competitors: [...current.business.competitors, ...fresh].slice(0, 24) } } : current;
    });
    void (async () => {
      try {
        // The four closest come back fast and are shown at once; the whole list follows and brings the rest.
        if (chips) void suggestCompetitors(kit, true).then((quick) => put(quick.competitors ?? [])).catch(() => undefined);
        const payload = await suggestCompetitors(kit);
        const suggested = (payload.competitors ?? []).map((item) => ({ ...item, state: "confirmed" as const }));
        if (chips) put(payload.competitors ?? []);
        else onChange((current) => ({ ...current, business: { ...current.business, competitors: [...suggested, ...current.business.competitors.filter((item) => item.origin === "added")] } }));
        if (!suggested.length) setMessage(payload.provider === "mock" ? "Suggestions need a model key on the server. Add your competitors below." : payload.provider === "error" ? "Suggestions didn't come through this time. Add your competitors below." : "We couldn't name competitors from the site. Add them below.");
        setState("done");
      } catch (caught) {
        setMessage(caught instanceof Error ? caught.message : "Suggestions did not load.");
        setState("error");
      }
    })();
  }, [competitors.length, kit, onChange, chips]);

  /** Picks every one of them, or none. */
  function setAll(on: boolean) {
    onChange((current) => ({ ...current, business: { ...current.business, competitors: current.business.competitors.map((item) => ({ ...item, state: on ? "confirmed" as const : "suggested" as const })) } }));
  }

  function setOne(name: string, next: Competitor["state"]) {
    onChange((current) => ({ ...current, business: { ...current.business, competitors: current.business.competitors.map((item) => (item.name === name ? { ...item, state: next } : item)) } }));
  }

  async function add() {
    const value = typed.trim();
    if (!value) return;
    setAdding(true);
    try {
      const response = await fetch("/api/generate/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ add: value }),
      });
      const payload = (await response.json().catch(() => ({}))) as { competitor?: Competitor; error?: string };
      if (!payload.competitor) throw new Error(payload.error || "Could not add it.");
      const competitor = payload.competitor;
      onChange((current) => current.business.competitors.some((item) => item.name.toLowerCase() === competitor.name.toLowerCase())
        ? { ...current, business: { ...current.business, competitors: current.business.competitors.map((item) => (item.name.toLowerCase() === competitor.name.toLowerCase() ? { ...item, state: "confirmed" } : item)) } }
        : { ...current, business: { ...current.business, competitors: [...current.business.competitors, competitor].slice(0, 24) } });
      setTyped("");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not add it.");
    } finally {
      setAdding(false);
    }
  }

  const confirmed = competitors.filter((item) => item.state === "confirmed").length;
  // Each one's place among those that came with it, for a look that brings a batch in one after another.
  const places = useRef(new Map<string, number>());
  let place = 0;
  for (const item of competitors) if (!places.current.has(item.name)) places.current.set(item.name, place++);
  // The four closest are shown while the rest are still being found.
  const more = chips && state === "loading" && competitors.length > 0;
  // Waiting rows stand only while there is nothing to show: once companies are listed, the list is what there is.
  const loading = state === "loading" && !competitors.length;
  return (
    <div className="flex flex-col">
      <Heading title="Are these your competitors?" body="We'll study their ads so yours stand apart." />
      {loading ? (
        <div className="mt-[28px] grid gap-ws-5" aria-busy="true" aria-label="Finding competitors">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="onboarding-shimmer h-[64px] rounded-[10px]" />)}
        </div>
      ) : null}
      {message ? <InlineAlert className="mt-ws-12" status="info" persistent message={message} /> : null}
      {competitors.length ? (
        <div className="mt-[28px] grid max-h-[376px] gap-ws-5 overflow-y-auto" role="group" aria-label="Competitors">
          {chips && competitors.length > 1 ? (
            <Tile.Checkbox icon={SelectAllIcon} title="Select all" className={`${COMPETITOR_TILE} competitor-all`} checked={confirmed === competitors.length} onCheckedChange={(value) => setAll(value === true)}>
              <Check />
            </Tile.Checkbox>
          ) : null}
          {competitors.map((item) => (
            <Tile.Checkbox
              key={item.name}
              style={{ "--i": places.current.get(item.name) ?? 0 } as CSSProperties}
              icon={logoIcon(item.name, item.domain)}
              title={item.name}
              description={item.domain || (item.libraryAds ? `${item.libraryAds} ads in the library` : undefined)}
              className={COMPETITOR_TILE}
              checked={item.state === "confirmed"}
              onCheckedChange={(value) => setOne(item.name, value === true ? "confirmed" : "rejected")}
            >
              <Check />
            </Tile.Checkbox>
          ))}
          {more ? Array.from({ length: 3 }, (_, index) => <div key={`more${index}`} aria-hidden="true" className="competitor-more-chip onboarding-shimmer" />) : null}
        </div>
      ) : null}
      {chips ? <label htmlFor="competitor-more" className="competitor-more mt-ws-12 text-[14px] leading-[20px] text-ws-static-subtle">Anyone else?</label> : null}
      {open || chips ? (
        <form className="mt-ws-5 flex gap-ws-5" onSubmit={(event) => { event.preventDefault(); void add(); }}>
          <TextInput id={chips ? "competitor-more" : undefined} autoFocus={!chips} aria-label={chips ? undefined : "Competitor name or website"} placeholder={chips ? "Another competitor's name or website" : "Name or website"} value={typed} onChange={(event) => setTyped(event.target.value)} />
          <Button type="submit" preset="border" variant="secondary" className="rounded-ws-control-full" disabled={!typed.trim() || adding}>{adding ? "Adding" : "Add"}</Button>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-ws-5 flex h-[48px] w-full items-center gap-[10px] rounded-[10px] border border-dashed border-ws-static-base px-[14px] text-[14px] leading-[20px] text-[#a3a3a3] hover:text-ws-static-strong">
          <Hi icon={Add01Icon} size={16} />
          Add a competitor
        </button>
      )}
      {chips ? (
        // Nobody is led past this step: the button waits for a pick, and skipping is a quiet line under it.
        <Footer onBack={onBack} onNext={onNext} nextLabel={confirmed ? `Confirm ${confirmed}` : "Confirm"} nextDisabled={loading || !confirmed} aside={confirmed ? null : <SkipLink onClick={onNext} />} />
      ) : (
        <Footer onBack={onBack} onNext={onNext} nextLabel={confirmed ? `Confirm ${confirmed}` : "Skip for now"} nextDisabled={loading} />
      )}
    </div>
  );
}
