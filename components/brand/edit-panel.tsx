"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Accordion, Button, FormField, IconButton, MultiSelect, Select, TextInput, Textarea, Tile } from "@wideset/react";
import { Add01Icon, Delete02Icon, Tick02Icon, Upload01Icon } from "@hugeicons/core-free-icons";
import { logoContrast, logoFromFile, logoVersionFromFile } from "@/components/logo-upload";
import { FILTER_TRIGGER, FilterChevron } from "@/components/filter-column-icons";
import { Hi, hi } from "@/components/hugeicon";
import { ButtonsEditor, ColorsEditor, TypeEditor, VisualEditor, isHex, setBusiness, type EditorProps } from "@/components/onboarding-bento";
import { GOAL_CHOICES, PLATFORM_CHOICES, SELLS_CHOICES } from "@/components/onboarding-business";
import { PlainLogo } from "@/components/brand/parts";
import { PanelFrame } from "@/components/panel-frame";
import { applyEdits } from "@/lib/brand-edits";
import type { BrandPanel } from "@/lib/brand-strength";
import { adLogo } from "@/lib/generate/ad-logo";
import { darkGround, palette } from "@/lib/generate/templates";
import { asQuotes, emptyLogo, type AdGoal, type BrandKit, type KitQuote, type Platform, type SellsTo } from "@/lib/generate/types";

const AddIcon = hi(Add01Icon);
const RemoveIcon = hi(Delete02Icon);
const UploadIcon = hi(Upload01Icon);
const MAX_GOALS = 3;
const MAX_QUOTES = 4;
const MAX_PROOF = 6;
const MAX_CUSTOMERS = 16;

const TITLES: Record<BrandPanel, string> = { business: "Edit business", look: "Edit look", message: "Edit message", proof: "Edit proof" };

/** What stops a save, by field: the company has no name, a color is not a color, a quote is half filled in. */
type Problems = { name?: string; colors?: string; quotes?: { index: number; field: "text" | "name"; message: string } };
type GroupProps = EditorProps & { problems: Problems };

const quoteTouched = (quote: KitQuote) => Boolean(quote.text.trim() || quote.name.trim() || quote.role.trim() || quote.company.trim());

function problemsIn(kit: BrandKit): Problems {
  if (!kit.name.trim()) return { name: "Every ad needs a company name." };
  if (kit.colors.some((color) => !isHex(color.hex))) return { colors: "Use a hex code like #5B4CF5." };
  const quotes = kit.quotes ?? [];
  const index = quotes.findIndex((quote) => quoteTouched(quote) && !asQuotes([quote]).length);
  if (index < 0) return {};
  return { quotes: quotes[index].text.trim().length < 20
    ? { index, field: "text", message: "Use the whole quote, at least 20 characters." }
    : { index, field: "name", message: "Say who said it: a person or a company." } };
}

/** One table of the brand in one form. Nothing changes until Save changes; what was edited elsewhere meanwhile stays. */
export function EditPanel({ panel, field, kit, onSave, onClose }: {
  panel: BrandPanel | null;
  field: string | null;
  kit: BrandKit;
  onSave: (change: (kit: BrandKit) => BrandKit) => void;
  onClose: () => void;
}) {
  // The panel keeps its content while it slides away.
  const [shown, setShown] = useState<BrandPanel>("business");
  const [base, setBase] = useState(kit);
  const [draft, setDraft] = useState(kit);
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  if (panel && !open) {
    setOpen(true);
    setShown(panel);
    setBase(kit);
    setDraft(kit);
    setAsking(false);
    setProblems({});
  }
  if (!panel && open) setOpen(false);

  function change(next: BrandKit) {
    setDraft(next);
    setAsking(false);
    if (Object.keys(problems).length) setProblems({});
  }

  function save() {
    const found = problemsIn(draft);
    if (Object.keys(found).length) {
      setProblems(found);
      setAsking(false);
      requestAnimationFrame(() => {
        const wrong = document.querySelector<HTMLElement>("[data-slot=sidepanel-content] [aria-invalid=true]");
        wrong?.focus();
      });
      return;
    }
    if (draft !== base) onSave((current) => applyEdits(current, base, draft));
    onClose();
  }

  const groups: Record<BrandPanel, ReactNode> = {
    business: <BusinessGroup kit={draft} onChange={change} problems={problems} />,
    look: <LookGroup kit={draft} onChange={change} problems={problems} />,
    message: <MessageGroup kit={draft} onChange={change} problems={problems} />,
    proof: <ProofGroup kit={draft} onChange={change} problems={problems} />,
  };
  return (
    <PanelFrame
      title={TITLES[shown]}
      description="Changes apply when you save them."
      open={panel !== null}
      focusOn={field}
      // The cross, Escape and a click beside the panel must not throw away what was typed.
      onClose={() => (draft !== base && !asking ? setAsking(true) : onClose())}
      footer={asking ? (
        <div role="alert" className="flex w-full items-center gap-ws-5">
          <p className="min-w-0 flex-1 text-[13px] leading-[18px] font-medium text-ws-ink">Discard your changes?</p>
          <Button type="button" size="sm" preset="border" variant="secondary" className="px-ws-7" onClick={onClose}>Discard</Button>
          <Button type="button" size="sm" className="px-ws-7" onClick={() => setAsking(false)}>Keep editing</Button>
        </div>
      ) : (
        <>
          <Button type="button" size="sm" preset="border" variant="secondary" className="px-ws-7" onClick={onClose}>Cancel</Button>
          <Button type="button" size="sm" className="ml-auto px-ws-7" onClick={save}>Save changes</Button>
        </>
      )}
    >
      {groups[shown]}
    </PanelFrame>
  );
}

/** Every section starts open but the ones a reader rarely changes. */
function Sections({ items }: { items: { title: string; folded?: boolean; children: ReactNode }[] }) {
  return (
    <Accordion type="multiple" defaultValue={items.filter((item) => !item.folded).map((item) => item.title)} className="panel-sections">
      {items.map((item) => (
        <Accordion.Item key={item.title} value={item.title}>
          <Accordion.Trigger className={FILTER_TRIGGER}><Accordion.Title>{item.title}</Accordion.Title><FilterChevron /></Accordion.Trigger>
          <Accordion.Content>{item.children}</Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}

function AddAnother({ onClick, children = "Add another" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <Button type="button" size="xs" preset="ghost" variant="secondary" className="panel-add" onClick={onClick}>
      <Button.Icon icon={AddIcon} />
      {children}
    </Button>
  );
}

/** A list of short lines. The one being edited can open a second row with more about it. */
function ListField<T extends { name: string }>({ id, label, helper, items, blank, placeholder, max, onChange, more }: {
  id: string;
  label: string;
  helper?: string;
  items: T[];
  blank: T;
  placeholder: string;
  max: number;
  onChange: (items: T[]) => void;
  more?: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  // Stays on the last row that was edited: a row that closed on blur would move the button being clicked.
  const [opened, setOpened] = useState<number | null>(null);
  const rows = items.length ? items : [blank];
  const update = (index: number, patch: Partial<T>) => onChange(rows.map((item, at) => (at === index ? { ...item, ...patch } : item)));
  function add() {
    if (rows[rows.length - 1].name.trim()) onChange([...rows, blank]);
    requestAnimationFrame(() => {
      const inputs = list.current?.querySelectorAll<HTMLInputElement>("input[data-line]");
      inputs?.[inputs.length - 1]?.focus();
    });
  }
  return (
    <FormField label={label} id={`edit-${id}`} helperText={helper} WrapperComponent="fieldset" data-field={id}>
      <div ref={list} role="group" aria-labelledby={`edit-${id}`} className="grid gap-ws-5">
        {rows.map((item, index) => (
          <div key={index} className="grid gap-ws-5">
            <TextInput>
              <TextInput.Input data-line="" aria-label={`${label} ${index + 1}`} placeholder={placeholder} value={item.name} onFocus={() => setOpened(index)} onChange={(event: React.ChangeEvent<HTMLInputElement>) => update(index, { name: event.target.value } as Partial<T>)} />
              {items.length ? (
                <TextInput.Suffix inner>
                  <TextInput.IconButton icon={RemoveIcon} aria-label={`Remove ${item.name.trim() || `line ${index + 1}`}`} onClick={() => { setOpened(null); onChange(items.filter((_, at) => at !== index)); }} />
                </TextInput.Suffix>
              ) : null}
            </TextInput>
            {more && opened === index ? more(item, (patch) => update(index, patch), index) : null}
          </div>
        ))}
        {rows.length < max ? <AddAnother onClick={add} /> : null}
      </div>
    </FormField>
  );
}

function BusinessGroup({ kit, onChange, problems }: GroupProps) {
  const { business } = kit;
  const set = (patch: Partial<BrandKit["business"]>) => setBusiness(kit, onChange, patch);
  return (
    <Sections
      items={[
        { title: "Company", children: (
          <>
            <FormField label="Company name" htmlFor="edit-name" errorText={problems.name} data-field="name">
              <TextInput id="edit-name" variant={problems.name ? "danger" : "primary"} value={kit.name} onChange={(event) => onChange({ ...kit, name: event.target.value })} />
            </FormField>
            <FormField label="What you do" htmlFor="edit-summary" data-field="summary">
              <Textarea id="edit-summary" rows={3} placeholder="One or two sentences." value={business.summary} onChange={(event) => set({ summary: event.target.value })} />
            </FormField>
            <ListField
              id="products"
              label="What you sell"
              items={business.products}
              blank={{ name: "", detail: "", price: "" }}
              placeholder="Product or plan"
              max={12}
              onChange={(products) => set({ products })}
              more={(product, update, index) => (
                <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-ws-5">
                  <TextInput aria-label={`What product ${index + 1} does`} placeholder="What it does, in one line" value={product.detail} onChange={(event) => update({ detail: event.target.value })} />
                  <TextInput aria-label={`Price of product ${index + 1}`} placeholder="Price" value={product.price} onChange={(event) => update({ price: event.target.value })} />
                </div>
              )}
            />
          </>
        ) },
        { title: "Customers", children: (
          <>
            <FormField label="Sells to" htmlFor="edit-sells">
              <Select id="edit-sells" className="w-full" placeholder="Companies, people or both" value={business.sellsTo ?? undefined} onValueChange={(value) => set({ sellsTo: value as SellsTo })} options={SELLS_CHOICES.map((item) => ({ value: item.value, label: item.title }))} />
            </FormField>
            <ListField
              id="buyers"
              label="Who buys"
              items={business.buyers}
              blank={{ name: "", detail: "", share: null }}
              placeholder="For example, head of support"
              max={8}
              onChange={(buyers) => set({ buyers })}
              more={(buyer, update, index) => (
                <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-ws-5">
                  <TextInput aria-label={`Why buyer ${index + 1} buys`} placeholder="Why they buy" value={buyer.detail} onChange={(event) => update({ detail: event.target.value })} />
                  <TextInput aria-label={`Share of buyer ${index + 1} in percent`} placeholder="Share, %" inputMode="numeric" value={buyer.share ?? ""} onChange={(event) => {
                    const share = Number.parseInt(event.target.value, 10);
                    update({ share: Number.isFinite(share) ? Math.max(0, Math.min(100, share)) : null });
                  }} />
                </div>
              )}
            />
          </>
        ) },
        { title: "Ads", children: (
          <>
            <FormField label="Goal" htmlFor="edit-goals" helperText={business.goals.length >= MAX_GOALS ? `${MAX_GOALS} is the most. Take one out to pick another.` : undefined} data-field="goals">
              <MultiSelect
                id="edit-goals"
                className="w-full"
                placeholder="Choose what an ad should bring"
                value={business.goals}
                maxVisibleTags={MAX_GOALS}
                multiValuesLabel="goals"
                onValueChange={(goals) => set({ goals: goals as AdGoal[] })}
                options={GOAL_CHOICES.map((goal) => ({ value: goal.value, label: goal.title, disabled: business.goals.length >= MAX_GOALS && !business.goals.includes(goal.value as AdGoal) }))}
              />
            </FormField>
            <FormField label="Platforms" id="edit-platforms" WrapperComponent="fieldset">
              <div role="group" aria-labelledby="edit-platforms" className="grid grid-cols-2 gap-ws-5">
                {PLATFORM_CHOICES.filter((item) => item.value !== "both").map((item) => {
                  const Mark = item.icon;
                  return (
                    <Tile.Checkbox
                      key={item.value}
                      aria-label={item.title}
                      className="brand-tile"
                      checked={business.platforms.includes(item.value as Platform)}
                      onCheckedChange={(value) => set({ platforms: value === true ? [...business.platforms, item.value as Platform] : business.platforms.filter((entry) => entry !== item.value) })}
                    >
                      {Mark ? <Mark className="size-ws-11 shrink-0" /> : null}
                      <span>{item.title}</span>
                      <span className="brand-tile-tick"><Hi icon={Tick02Icon} size={10} /></span>
                    </Tile.Checkbox>
                  );
                })}
              </div>
            </FormField>
          </>
        ) },
      ]}
    />
  );
}

function LogoField({ kit, onChange }: EditorProps) {
  const file = useRef<HTMLInputElement>(null);
  const known = Boolean(kit.logo.primary || kit.logo.icon);
  return (
    <div className="grid gap-ws-9" data-field="logo">
      <div className="flex items-center gap-ws-7">
        <PlainLogo kit={kit} />
        <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => file.current?.click()}>
          <Button.Icon icon={UploadIcon} />
          {known ? "Replace logo" : "Upload logo"}
        </Button>
        <input ref={file} type="file" accept="image/*,.svg" className="sr-only" tabIndex={-1} aria-label="Upload a logo" onChange={(event) => {
          const picked = event.target.files?.[0];
          event.target.value = "";
          if (!picked) return;
          void logoFromFile(picked, kit.logo || emptyLogo()).then((logo) => onChange({ ...kit, logo }), () => undefined);
        }} />
      </div>
      {known ? (
        <div className="grid grid-cols-2 gap-ws-5">
          <LogoGround kit={kit} ground="light" onChange={onChange} />
          <LogoGround kit={kit} ground="dark" onChange={onChange} />
        </div>
      ) : null}
    </div>
  );
}

/** The logo as ads print it on a light or a dark ground, and a way to give the brand's own version for it. */
function LogoGround({ kit, ground, onChange }: EditorProps & { ground: "light" | "dark" }) {
  const file = useRef<HTMLInputElement>(null);
  const logo = adLogo(kit.logo, ground === "dark");
  const colors = palette(kit, ground === "dark" ? "dark" : "page");
  const under = ground === "dark" ? darkGround(colors) : colors.bg;
  const src = logo?.chip ? null : logo?.src ?? null;
  const [seen, setSeen] = useState<{ src: string; value: number | null } | null>(null);
  useEffect(() => {
    let gone = false;
    if (src) void logoContrast(src, under).then((value) => { if (!gone) setSeen({ src, value }); });
    return () => { gone = true; };
  }, [src, under]);
  const weak = Boolean(src && seen?.src === src && seen.value !== null && seen.value < 1.8);
  return (
    <div className="grid content-start gap-ws-5">
      <div className="grid h-[72px] place-items-center rounded-ws-container-sm border border-ws-line px-ws-7" style={{ background: under }}>
        {logo ? <span className={logo.chip ? "rounded-ws-control-md bg-ws-static-container px-ws-5 py-ws-3" : undefined}><img src={logo.src} alt={`${kit.name} logo on a ${ground} background`} className="max-h-[28px] max-w-full object-contain" /></span> : null}
      </div>
      <div className="flex items-center justify-between gap-ws-5 text-[13px] leading-[18px]">
        <span className="text-ws-muted">{ground === "dark" ? "On dark" : "On light"}</span>
        <Button type="button" size="xs" preset="ghost" variant="secondary" aria-label={`Upload the logo for ${ground} backgrounds`} onClick={() => file.current?.click()}>Replace</Button>
      </div>
      {weak ? <p className="text-[13px] leading-[18px] text-ws-semantic-negative">{`Hard to see here. Upload the version you use on ${ground} backgrounds.`}</p> : null}
      <input ref={file} type="file" accept="image/*,.svg" className="sr-only" tabIndex={-1} aria-label={`Logo for ${ground} backgrounds`} onChange={(event) => {
        const picked = event.target.files?.[0];
        event.target.value = "";
        if (picked) void logoVersionFromFile(picked, kit.logo, ground).then((next) => onChange({ ...kit, logo: next }), () => undefined);
      }} />
    </div>
  );
}

function LookGroup({ kit, onChange }: GroupProps) {
  return (
    <Sections
      items={[
        { title: "Logo", children: <LogoField kit={kit} onChange={onChange} /> },
        { title: "Colors", children: <div data-field="colors"><ColorsEditor kit={kit} onChange={onChange} /></div> },
        { title: "Fonts", children: <div data-field="fonts"><TypeEditor kit={kit} onChange={onChange} /></div> },
        { title: "Buttons", folded: true, children: <ButtonsEditor kit={kit} onChange={onChange} /> },
        { title: "Images", folded: true, children: <VisualEditor kit={kit} onChange={onChange} /> },
      ]}
    />
  );
}

function MessageGroup({ kit, onChange }: GroupProps) {
  const { business } = kit;
  const set = (patch: Partial<BrandKit["business"]>) => setBusiness(kit, onChange, patch);
  return (
    <Sections
      items={[
        { title: "Positioning", children: (
          <>
            <FormField label="Positioning" htmlFor="edit-positioning" data-field="positioning">
              <Textarea id="edit-positioning" rows={3} placeholder={kit.tagline ? `Your site says "${kit.tagline}". How do you differ from the alternatives?` : "How do you differ from the alternatives?"} value={business.positioning} onChange={(event) => set({ positioning: event.target.value })} />
            </FormField>
            <FormField label="What only you do" htmlFor="edit-edge">
              <Textarea id="edit-edge" rows={3} placeholder="The one thing a rival can't copy into their ad." value={business.edge} onChange={(event) => set({ edge: event.target.value })} />
            </FormField>
            <FormField label="Problem you solve" htmlFor="edit-problem">
              <Textarea id="edit-problem" rows={3} placeholder="What was wrong before customers found you." value={business.problem} onChange={(event) => set({ problem: event.target.value })} />
            </FormField>
          </>
        ) },
        { title: "Voice", children: (
          <>
            <FormField label="Tone of voice" htmlFor="edit-voice" data-field="voice">
              <Textarea id="edit-voice" rows={3} placeholder="Plain and confident. Short sentences. No buzzwords." value={kit.voice} onChange={(event) => onChange({ ...kit, voice: event.target.value })} />
            </FormField>
            <FormField label="Rules" htmlFor="edit-rules" helperText="Legal lines are used word for word. Everything else guides the copy.">
              <Textarea id="edit-rules" rows={5} placeholder={"Required: \"Terms apply.\"\nWe can say: cuts reporting time in half.\nNever say: cheap, AI-powered."} value={business.notes} onChange={(event) => set({ notes: event.target.value.slice(0, 4000) })} />
            </FormField>
          </>
        ) },
      ]}
    />
  );
}

const BLANK_QUOTE: KitQuote = { text: "", name: "", role: "", company: "" };

function ProofGroup({ kit, onChange, problems }: GroupProps) {
  const lines = (items: string[]) => items.map((name) => ({ name }));
  return (
    <Sections
      items={[
        { title: "Numbers", children: (
          <ListField id="proof" label="Numbers and results" helper="Ads use no other numbers." items={lines(kit.proof)} blank={{ name: "" }} placeholder="Cuts first response time by 40%" max={MAX_PROOF} onChange={(items) => onChange({ ...kit, proof: items.map((item) => item.name) })} />
        ) },
        { title: "Quotes", children: <QuotesField kit={kit} onChange={onChange} problems={problems} /> },
        { title: "Customers", children: (
          <ListField id="customers" label="Customers an ad may name" items={lines(kit.business.customers)} blank={{ name: "" }} placeholder="Company name" max={MAX_CUSTOMERS} onChange={(items) => setBusiness(kit, onChange, { customers: items.map((item) => item.name) })} />
        ) },
      ]}
    />
  );
}

/** An ad prints a quote word for word, so a half filled one stops the save instead of getting lost. */
function QuotesField({ kit, onChange, problems }: GroupProps) {
  const saved = kit.quotes ?? [];
  const quotes = saved.length ? saved : [BLANK_QUOTE];
  const wrong = problems.quotes;
  const set = (index: number, patch: Partial<KitQuote>) => onChange({ ...kit, quotes: quotes.map((quote, at) => (at === index ? { ...quote, ...patch } : quote)) });
  return (
    <div className="grid gap-ws-11" data-field="quotes">
      {quotes.map((quote, index) => {
        const error = wrong?.index === index ? wrong : null;
        const label = quotes.length > 1 ? `Quote ${index + 1}` : "Quote";
        return (
          <div key={index} role="group" aria-label={label} className="grid gap-ws-5 border-t border-ws-line pt-ws-11 first:border-t-0 first:pt-ws-0">
            <FormField label={label} htmlFor={`edit-quote-${index}`} errorText={error?.field === "text" ? error.message : undefined}>
              <Textarea id={`edit-quote-${index}`} rows={3} placeholder="Exactly as the customer said it." variant={error?.field === "text" ? "danger" : "primary"} value={quote.text} onChange={(event) => set(index, { text: event.target.value })} />
            </FormField>
            <FormField label={<span className="sr-only">{`Who said quote ${index + 1}`}</span>} htmlFor={`edit-quote-name-${index}`} errorText={error?.field === "name" ? error.message : undefined} className="quiet-label">
              <TextInput id={`edit-quote-name-${index}`} placeholder="Name" variant={error?.field === "name" ? "danger" : "primary"} value={quote.name} onChange={(event) => set(index, { name: event.target.value })} />
            </FormField>
            <div className="grid grid-cols-2 gap-ws-5">
              <TextInput aria-label={`Role of the person behind quote ${index + 1}`} placeholder="Role" value={quote.role} onChange={(event) => set(index, { role: event.target.value })} />
              <TextInput aria-label={`Company behind quote ${index + 1}`} placeholder="Company" value={quote.company} onChange={(event) => set(index, { company: event.target.value })} />
            </div>
            {saved.length ? (
              <Button type="button" size="xs" preset="ghost" variant="secondary" className="panel-add" aria-label={`Remove quote ${index + 1}`} onClick={() => onChange({ ...kit, quotes: saved.filter((_, at) => at !== index) })}>
                <Button.Icon icon={RemoveIcon} />
                Remove
              </Button>
            ) : null}
          </div>
        );
      })}
      {quotes.length < MAX_QUOTES && quoteTouched(quotes[quotes.length - 1]) ? <AddAnother onClick={() => onChange({ ...kit, quotes: [...quotes, BLANK_QUOTE] })}>Add another quote</AddAnother> : null}
    </div>
  );
}
