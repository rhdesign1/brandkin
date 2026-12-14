"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import {
  Button,
  Card,
  Chip,
  FileItem,
  FileUpload,
  FormField,
  IconButton,
  InlineAlert,
  SegmentedControl,
  StatusBadge,
  TextInput,
  Textarea,
  Tile,
} from "@wideset/react";
import {
  Add01Icon,
  Briefcase01Icon,
  Building03Icon,
  Calendar03Icon,
  Cancel01Icon,
  CheckmarkBadge01Icon,
  Delete02Icon,
  Image02Icon,
  JusticeScale01Icon,
  TaskDone01Icon,
  Facebook02Icon,
  Linkedin01Icon,
  Megaphone01Icon,
  Money03Icon,
  Presentation01Icon,
  Rocket01Icon,
  UserAdd01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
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
const LinkedInIcon = hi(Linkedin01Icon);
const MetaIcon = hi(Facebook02Icon);
const CompanyIcon = hi(Building03Icon);
const PeopleIcon = hi(UserGroupIcon);
const AddIcon = hi(Add01Icon);
const RemoveIcon = hi(Delete02Icon);
const CloseIcon = hi(Cancel01Icon);

export type ReadingState = { host: string; stage: string; busy: boolean; ready: boolean; error: string | null };

/** The page's heading block. Same scale as the other onboarding steps. */
function Heading({ title, body }: { title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="text-[40px] leading-[44px] font-medium tracking-[-0.025em]">{title}</h1>
      {body ? <p className="typography-body-md mt-ws-7 max-w-md text-ws-static-subtle">{body}</p> : null}
    </div>
  );
}

function Footer({ onBack, onNext, nextLabel, nextDisabled, aside }: { onBack?: () => void; onNext: () => void; nextLabel: string; nextDisabled?: boolean; aside?: ReactNode }) {
  return (
    <div className="mt-ws-14 flex items-center gap-ws-5 border-t border-ws-static-subtle pt-ws-12">
      {onBack ? <Button type="button" preset="border" variant="secondary" onClick={onBack}>Back</Button> : null}
      <div className="ml-auto flex items-center gap-ws-7">
        {aside}
        <Button type="button" onClick={onNext} disabled={nextDisabled}>{nextLabel}</Button>
      </div>
    </div>
  );
}

type Choice = { value: string; title: string; description?: string; icon?: ReturnType<typeof hi> };

const PLATFORM_CHOICES: Choice[] = [
  { value: "LinkedIn", title: "LinkedIn", description: "Sponsored content", icon: LinkedInIcon },
  { value: "Meta", title: "Meta", description: "Facebook and Instagram", icon: MetaIcon },
  { value: "both", title: "Both" },
];

const SELLS_CHOICES: Choice[] = [
  { value: "b2b", title: "Companies", description: "B2B", icon: CompanyIcon },
  { value: "b2c", title: "People", description: "B2C", icon: PeopleIcon },
  { value: "both", title: "Both", description: "B2B and B2C" },
];

/** The short questions asked while the site is read. One screen each, one click each. */
export const QUESTION_COUNT = 3;

function questionOf(index: number, business: BusinessProfile): { title: string; body: string; choices: Choice[]; value: string; pick: (value: string) => BusinessProfile } {
  if (index === 0) {
    return {
      title: "What should the ads do?",
      body: "Every ad is written for this.",
      choices: AD_GOALS.map((goal) => ({ value: goal.id, title: goal.label, description: goal.detail, icon: GOAL_ICONS[goal.id] })),
      value: business.goals[0] ?? "",
      pick: (value) => ({ ...business, goals: [value as AdGoal] }),
    };
  }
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

/** Step: one question per screen, asked while the site is read. A click answers and moves on; number keys pick too. */
export function AboutStep({ business, index, onChange, onIndex, onBack, onDone }: {
  business: BusinessProfile;
  index: number;
  onChange: (next: BusinessProfile) => void;
  onIndex: (index: number) => void;
  onBack: () => void;
  onDone: () => void;
}) {
  const question = questionOf(index, business);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const answer = useRef<(value: string) => void>(() => undefined);

  answer.current = (value: string) => {
    onChange(question.pick(value));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (index + 1 < QUESTION_COUNT) onIndex(index + 1);
      else onDone();
    }, 260);
  };

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const number = Number.parseInt(event.key, 10);
      const choice = Number.isFinite(number) ? question.choices[number - 1] : undefined;
      if (!choice) return;
      event.preventDefault();
      answer.current(choice.value);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question.choices]);

  const many = question.choices.length > 4;
  return (
    <div key={index} className="onboarding-step flex flex-col items-center">
      <Heading title={question.title} body={question.body} />
      <p className="typography-label-sm mt-ws-9 text-ws-static-subtle" aria-live="polite">{index + 1} of {QUESTION_COUNT}</p>
      <Tile.RadioGroup
        aria-label={question.title}
        className={`mt-ws-12 grid w-full gap-ws-5 ${many ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}
        value={question.value}
        onValueChange={(value) => answer.current(value)}
      >
        {question.choices.map((choice, at) => (
          <Tile.Radio
            key={choice.value}
            value={choice.value}
            icon={choice.icon}
            title={choice.title}
            description={choice.description}
            onClick={() => { if (choice.value === question.value) answer.current(choice.value); }}
          >
            <span aria-hidden="true" className="typography-label-sm ml-auto grid size-ws-12 shrink-0 place-items-center self-start rounded-ws-control-sm border border-ws-static-base text-ws-static-subtle">{at + 1}</span>
          </Tile.Radio>
        ))}
      </Tile.RadioGroup>
      <p className="typography-body-sm mt-ws-9 text-ws-static-subtle">You can also press a number</p>
      <Button type="button" preset="ghost" variant="secondary" className="mt-ws-12" onClick={() => (index > 0 ? onIndex(index - 1) : onBack())}>Back</Button>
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
    <section className="mt-ws-14">
      <h2 className="typography-title-sm">{label}</h2>
      {items.length === 0 ? <p className="typography-body-sm mt-ws-5 text-ws-static-subtle">{empty}</p> : null}
      <div className="mt-ws-7 grid gap-ws-7">
        {items.map((item, index) => (
          <div key={index} className="flex items-start gap-ws-5">
            <div className="grid min-w-0 flex-1 gap-ws-5">{render(item, index)}</div>
            <IconButton icon={RemoveIcon} aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} variant="secondary" preset="ghost" size="sm" onClick={() => onRemove(index)} />
          </div>
        ))}
      </div>
      <Button type="button" preset="ghost" variant="secondary" size="sm" className="mt-ws-5" onClick={onAdd}>
        <Button.Icon icon={AddIcon} />
        {addLabel}
      </Button>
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

function sizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function uploadOne(file: File, kind: BrandAssetKind): Promise<BrandAsset> {
  const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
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
function kindOf(file: File): BrandAssetKind {
  const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
  if (mime === "application/pdf") return "manual";
  if (mime === "image/svg+xml") return "customer-logo";
  return "ad";
}

const IMAGE_KINDS: { value: BrandAssetKind; label: string }[] = [
  { value: "ad", label: "Ad" },
  { value: "screenshot", label: "Product" },
  { value: "customer-logo", label: "Customer logo" },
];

const WHAT_TO_ADD: { icon: ReturnType<typeof hi>; title: string; body: string }[] = [
  { icon: hi(Image02Icon), title: "Brand assets", body: "Logos, product shots, ads you ran" },
  { icon: hi(JusticeScale01Icon), title: "Legal requirements", body: "Disclaimers, required lines" },
  { icon: hi(CheckmarkBadge01Icon), title: "Product claims", body: "What you can say about the product" },
  { icon: hi(TaskDone01Icon), title: "Do's and don'ts", body: "Brand guidelines, words to avoid" },
];

/** Step: files and rules the site cannot give us. All optional. */
export function AssetsStep({ kit, onChange, onBack, onNext }: { kit: BrandKit; onChange: (update: (kit: BrandKit) => BrandKit) => void; onBack: () => void; onNext: () => void }) {
  const business = kit.business;
  const [mode, setMode] = useState<"files" | "text">("files");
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

  function retag(key: string, kind: BrandAssetKind) {
    onChange((current) => ({ ...current, business: { ...current.business, assets: current.business.assets.map((item) => (item.key === key ? { ...item, kind } : item)) } }));
  }

  function drop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length) void addFiles(files);
  }

  const manual = business.manual;
  const busy = uploads.some((item) => item.state === "uploading") || manualState === "reading";
  const given = business.assets.length > 0 || business.notes.trim().length > 0;
  return (
    <div className="flex flex-col">
      <Heading title="Add your brand files" body="Anything the site doesn't show. All optional, and you can add more later." />
      <div className="mt-ws-14 grid gap-ws-12 md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <SegmentedControl aria-label="Add files or paste text" value={mode} onValueChange={(value) => setMode(value === "text" ? "text" : "files")}>
            <SegmentedControl.Item value="files">Files</SegmentedControl.Item>
            <SegmentedControl.Item value="text">Paste text</SegmentedControl.Item>
          </SegmentedControl>
          {mode === "files" ? (
            <>
              <FileUpload
                className="mt-ws-9"
                browse
                onBrowse={() => (document.getElementById("brand-files") as HTMLInputElement | null)?.click()}
                isDragActive={dragging}
                labels={{ dropzone: "Drop photos, videos or PDFs here", dropzoneBrowse: "Drop photos, videos or PDFs here, or", browse: "Choose files" }}
                zoneProps={{
                  onDragOver: (event) => { event.preventDefault(); setDragging(true); },
                  onDragLeave: () => setDragging(false),
                  onDrop: drop,
                }}
                inputProps={{
                  id: "brand-files",
                  accept: ACCEPT,
                  multiple: true,
                  "aria-label": "Add brand files",
                  onChange: (event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    if (files.length) void addFiles(files);
                  },
                }}
              />
              {business.assets.length || uploads.length ? (
                <div className="mt-ws-9 grid gap-ws-7">
                  {business.assets.map((asset) => (
                    <div key={asset.key} className="grid gap-ws-5">
                      <FileItem onRemove={() => remove(asset.key)}>
                        {asset.mime.startsWith("image/") ? <FileItem.Thumbnail src={assetUrl(asset.key)} alt="" /> : <FileItem.Thumbnail name={asset.name} mimeType={asset.mime} />}
                        <FileItem.Title>{asset.name}</FileItem.Title>
                        <FileItem.Description>{asset.kind === "manual" ? `Brand manual · ${sizeLabel(asset.size)}` : sizeLabel(asset.size)}</FileItem.Description>
                      </FileItem>
                      {asset.mime.startsWith("image/") && asset.mime !== "image/svg+xml" ? (
                        <SegmentedControl size="sm" aria-label={`What ${asset.name} is`} value={asset.kind} onValueChange={(value) => retag(asset.key, value as BrandAssetKind)}>
                          {IMAGE_KINDS.map((item) => <SegmentedControl.Item key={item.value} value={item.value}>{item.label}</SegmentedControl.Item>)}
                        </SegmentedControl>
                      ) : null}
                    </div>
                  ))}
                  {uploads.map((upload) => (
                    <FileItem key={upload.id} isLoading={upload.state === "uploading"} error={upload.state === "error" ? upload.error : undefined}>
                      <FileItem.Thumbnail name={upload.name} mimeType={upload.mime} />
                      <FileItem.Title>{upload.name}</FileItem.Title>
                      <FileItem.Description>{sizeLabel(upload.size)}</FileItem.Description>
                    </FileItem>
                  ))}
                </div>
              ) : null}
              {manualState === "reading" ? <p className="typography-body-sm mt-ws-7 text-ws-static-subtle" aria-live="polite">Reading the brand manual. This can take half a minute.</p> : null}
              {manualState === "error" && manualError ? <InlineAlert className="mt-ws-7" status="info" persistent message={`${manualError} The file is kept.`} /> : null}
              {manual && business.assets.some((item) => item.key === manual.key) ? <ManualSummary manual={manual} /> : null}
            </>
          ) : (
            <FormField label="Rules and facts" htmlFor="brand-notes" helperText="Legal lines are used word for word. Everything else guides the copy." className="mt-ws-9">
              <Textarea id="brand-notes" rows={8} placeholder={"Required: \"Terms apply.\"\nWe can say: cuts reporting time in half.\nNever say: cheap, AI-powered."} value={business.notes} onChange={(event) => onChange((current) => ({ ...current, business: { ...current.business, notes: event.target.value.slice(0, 4000) } }))} />
            </FormField>
          )}
        </div>
        <Card variant="bordered" className="self-start">
          <Card.Header>
            <Card.Title asChild><h2>What to add</h2></Card.Title>
          </Card.Header>
          <Card.Content contentClassName="grid gap-ws-9">
            {WHAT_TO_ADD.map((item) => (
              <div key={item.title} className="flex gap-ws-7">
                <item.icon className="mt-[2px] size-5 shrink-0 text-ws-static-subtle" />
                <div>
                  <p className="typography-label-md">{item.title}</p>
                  <p className="typography-body-sm text-ws-static-subtle">{item.body}</p>
                </div>
              </div>
            ))}
          </Card.Content>
        </Card>
      </div>
      <div className="mt-ws-14 flex items-center gap-ws-5 border-t border-ws-static-subtle pt-ws-12">
        <Button type="button" preset="ghost" variant="secondary" onClick={onBack}>Back</Button>
        <div className="ml-auto flex items-center gap-ws-7">
          {busy ? <span className="typography-body-sm text-ws-static-subtle">Wait for the uploads to finish</span> : null}
          {given ? <Button type="button" onClick={onNext} disabled={busy}>Continue</Button> : <Button type="button" preset="border" variant="secondary" onClick={onNext} disabled={busy}>Skip for now</Button>}
        </div>
      </div>
    </div>
  );
}

function ManualSummary({ manual }: { manual: NonNullable<BusinessProfile["manual"]> }) {
  return (
    <div className="mt-ws-7 rounded-ws-container-md border border-ws-static-subtle bg-ws-static-container p-ws-9">
      <p className="typography-label-md">What the manual says</p>
      {manual.summary ? <p className="typography-body-sm mt-ws-5">{manual.summary}</p> : null}
      {manual.voice ? <p className="typography-body-sm mt-ws-5 text-ws-static-subtle">Voice: {manual.voice}</p> : null}
      {manual.dos.length || manual.donts.length ? (
        <div className="mt-ws-7 grid gap-ws-7 sm:grid-cols-2">
          <RuleList title="Do" items={manual.dos} />
          <RuleList title="Don't" items={manual.donts} />
        </div>
      ) : null}
      {manual.colors.length || manual.fonts.length ? (
        <p className="typography-body-sm mt-ws-7 text-ws-static-subtle">{[...manual.colors, ...manual.fonts].join(" · ")}</p>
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

/** Step: competitors the model suggests, confirmed or turned down, plus the ones the person adds. */
export function CompetitorsStep({ kit, onChange, onBack, onNext }: { kit: BrandKit; onChange: (update: (kit: BrandKit) => BrandKit) => void; onBack: () => void; onNext: () => void }) {
  const competitors = kit.business.competitors;
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">(competitors.length ? "done" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [adding, setAdding] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current || competitors.length) return;
    asked.current = true;
    setState("loading");
    void (async () => {
      try {
        const response = await fetch("/api/generate/competitors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kit: { ...kit, logo: undefined, visual: undefined } }),
        });
        const payload = (await response.json().catch(() => ({}))) as { competitors?: Competitor[]; provider?: string; error?: string };
        if (!response.ok) throw new Error(payload.error || "Suggestions did not load.");
        const suggested = (payload.competitors ?? []).map((item) => ({ ...item, state: "confirmed" as const }));
        onChange((current) => ({ ...current, business: { ...current.business, competitors: [...suggested, ...current.business.competitors.filter((item) => item.origin === "added")] } }));
        if (!suggested.length) setMessage(payload.provider === "mock" ? "Suggestions need a model key on the server. Add your competitors below." : "We couldn't name competitors from the site. Add them below.");
        setState("done");
      } catch (caught) {
        setMessage(caught instanceof Error ? caught.message : "Suggestions did not load.");
        setState("error");
      }
    })();
  }, [competitors.length, kit, onChange]);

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
  return (
    <div className="flex flex-col">
      <Heading title="Are these your competitors?" body="Untick the ones that aren't. We'll show you their ads and you can make your own version of any of them." />
      {state === "loading" ? (
        <div className="mt-ws-12 grid gap-ws-5 sm:grid-cols-2" aria-busy="true" aria-label="Finding competitors">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-[84px] animate-pulse rounded-ws-container-md bg-ws-static-container" />)}
        </div>
      ) : null}
      {message ? <InlineAlert className="mt-ws-12" status="info" persistent message={message} /> : null}
      {competitors.length ? (
        <div className="mt-ws-12 grid gap-ws-5 sm:grid-cols-2" role="group" aria-label="Competitors">
          {competitors.map((item) => (
            <Tile.Checkbox
              key={item.name}
              title={item.name}
              description={[item.domain, item.reason, item.libraryAds ? `${item.libraryAds} ads in the library` : ""].filter(Boolean).join(" · ")}
              checked={item.state === "confirmed"}
              onCheckedChange={(value) => setOne(item.name, value === true ? "confirmed" : "rejected")}
            >
              <Tile.Indicator />
            </Tile.Checkbox>
          ))}
        </div>
      ) : null}
      <form className="mt-ws-12 flex max-w-md gap-ws-5" onSubmit={(event) => { event.preventDefault(); void add(); }}>
        <TextInput aria-label="Competitor name or website" placeholder="Add a competitor: name or website" value={typed} onChange={(event) => setTyped(event.target.value)} />
        <Button type="submit" preset="border" variant="secondary" disabled={!typed.trim() || adding}>{adding ? "Adding" : "Add"}</Button>
      </form>
      <Footer onBack={onBack} onNext={onNext} nextLabel={confirmed ? `Confirm ${confirmed}` : "Skip for now"} nextDisabled={state === "loading"} />
    </div>
  );
}

/** Right-hand board for the business steps: what we know so far, filling in as the person goes. */
export function ProfilePanel({ kit, business, reading }: { kit: BrandKit | null; business: BusinessProfile; reading: ReadingState }) {
  const goal = AD_GOALS.find((item) => item.id === business.goals[0]);
  const confirmed = business.competitors.filter((item) => item.state === "confirmed");
  const rows: { label: string; value: string; ready: boolean }[] = [
    { label: "Goal", value: goal ? [goal.label, ...business.goals.slice(1).map((id) => AD_GOALS.find((item) => item.id === id)?.label)].filter(Boolean).join(", ") : "Not picked", ready: Boolean(goal) },
    { label: "Platforms", value: business.platforms.join(", ") || "Not picked", ready: business.platforms.length > 0 },
    { label: "Sells to", value: business.sellsTo === "b2b" ? "Companies" : business.sellsTo === "b2c" ? "People" : business.sellsTo === "both" ? "Companies and people" : "Not picked", ready: Boolean(business.sellsTo) },
    { label: "Products", value: business.products.length ? business.products.slice(0, 3).map((item) => item.name).filter(Boolean).join(", ") + (business.products.length > 3 ? ` +${business.products.length - 3}` : "") : kit ? "None found" : "Reading", ready: business.products.length > 0 },
    { label: "Who buys", value: business.buyers.length ? business.buyers.map((item) => item.name).filter(Boolean).slice(0, 2).join("; ") : kit ? "None found" : "Reading", ready: business.buyers.length > 0 },
    { label: "Positioning", value: business.positioning || (kit ? "Not set" : "Reading"), ready: Boolean(business.positioning) },
    { label: "Customers", value: business.customers.length ? business.customers.slice(0, 4).join(", ") + (business.customers.length > 4 ? ` +${business.customers.length - 4}` : "") : kit ? "None found" : "Reading", ready: business.customers.length > 0 },
    { label: "Files", value: business.assets.length || business.figmaLinks.length ? `${business.assets.length} ${business.assets.length === 1 ? "file" : "files"}${business.figmaLinks.length ? `, ${business.figmaLinks.length} Figma` : ""}` : "None yet", ready: business.assets.length + business.figmaLinks.length > 0 },
    { label: "Competitors", value: confirmed.length ? confirmed.slice(0, 4).map((item) => item.name).join(", ") + (confirmed.length > 4 ? ` +${confirmed.length - 4}` : "") : "Not confirmed", ready: confirmed.length > 0 },
  ];
  return (
    <div className="flex flex-col gap-ws-7 self-start rounded-ws-container-lg bg-ws-static-container p-ws-9 lg:sticky lg:top-ws-9">
      <div className="flex items-center justify-between gap-ws-5 px-ws-3">
        <span className="typography-title-sm">{kit?.name || reading.host || "Your business"}</span>
        <StatusBadge size="sm" color={reading.error ? "negative" : kit ? "positive" : "info"}>{reading.error ? "Reading stopped" : kit ? "Read" : "Reading"}</StatusBadge>
      </div>
      {business.summary ? <p className="typography-body-sm px-ws-3 text-ws-static-subtle">{business.summary}</p> : null}
      <dl className="grid gap-ws-3">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-ws-9 rounded-ws-container-sm bg-ws-static-background px-ws-9 py-ws-7">
            <dt className="typography-label-sm shrink-0 text-ws-static-subtle">{row.label}</dt>
            <dd className={`typography-body-sm min-w-0 truncate text-right ${row.ready ? "text-ws-static-strong" : "text-ws-static-subtle"}`}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
