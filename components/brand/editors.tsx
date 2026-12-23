"use client";

import { useState } from "react";
import { Button, FormField, IconButton, TextInput, Textarea, Tile } from "@wideset/react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { setBusiness, type EditorProps } from "@/components/onboarding-bento";
import { GOAL_CHOICES, PLATFORM_CHOICES, SELLS_CHOICES, TextBlock } from "@/components/onboarding-business";
import { asQuotes, quoteByline, type AdGoal, type KitQuote, type Platform, type SellsTo } from "@/lib/generate/types";

const RemoveIcon = hi(Delete02Icon);
const MAX_GOALS = 3;
const MAX_QUOTES = 4;

/** Goal, platforms and who they sell to: the three questions from setup, on one panel. */
export function AnswersEditor({ kit, onChange }: EditorProps) {
  const { goals, platforms, sellsTo } = kit.business;
  return (
    <div className="grid gap-ws-14">
      <FormField label="Goal" id="brand-goals" helperText={`Pick up to ${MAX_GOALS}.`} WrapperComponent="fieldset">
        <div role="group" aria-labelledby="brand-goals" className="grid grid-cols-2 gap-ws-5">
          {GOAL_CHOICES.map((goal) => {
            const checked = goals.includes(goal.value as AdGoal);
            return (
              <Tile.Checkbox
                key={goal.value}
                title={goal.title}
                checked={checked}
                disabled={!checked && goals.length >= MAX_GOALS}
                onCheckedChange={(value) => setBusiness(kit, onChange, { goals: value === true ? [...goals, goal.value as AdGoal] : goals.filter((item) => item !== goal.value) })}
              />
            );
          })}
        </div>
      </FormField>
      <FormField label="Where you run ads" id="brand-platforms" WrapperComponent="fieldset">
        <div role="group" aria-labelledby="brand-platforms" className="grid grid-cols-2 gap-ws-5">
          {PLATFORM_CHOICES.filter((item) => item.value !== "both").map((item) => (
            <Tile.Checkbox
              key={item.value}
              title={item.title}
              checked={platforms.includes(item.value as Platform)}
              onCheckedChange={(value) => setBusiness(kit, onChange, { platforms: value === true ? [...platforms, item.value as Platform] : platforms.filter((entry) => entry !== item.value) })}
            />
          ))}
        </div>
      </FormField>
      <FormField label="Who you sell to" id="brand-sells" WrapperComponent="fieldset">
        <Tile.RadioGroup aria-labelledby="brand-sells" className="grid gap-ws-5" value={sellsTo ?? ""} onValueChange={(value) => setBusiness(kit, onChange, { sellsTo: value as SellsTo })}>
          {SELLS_CHOICES.map((item) => <Tile.Radio key={item.value} value={item.value} title={item.title} />)}
        </Tile.RadioGroup>
      </FormField>
    </div>
  );
}

export function PositioningOnlyEditor({ kit, onChange }: EditorProps) {
  const { positioning, edge, problem } = kit.business;
  return (
    <div className="[&>*:first-child]:mt-0">
      <TextBlock id="brand-positioning" label="Positioning" helper="How you place yourself against the alternatives." rows={3} value={positioning} onChange={(value) => setBusiness(kit, onChange, { positioning: value })} />
      <TextBlock id="brand-edge" label="What only you do" rows={3} value={edge} onChange={(value) => setBusiness(kit, onChange, { edge: value })} />
      <TextBlock id="brand-problem" label="The problem you solve" rows={3} value={problem} onChange={(value) => setBusiness(kit, onChange, { problem: value })} />
    </div>
  );
}

export function VoiceEditor({ kit, onChange }: EditorProps) {
  return (
    <FormField label="How you write" htmlFor="brand-voice" helperText="Short sentences or long, formal or friendly, words you like and words you avoid.">
      <Textarea id="brand-voice" rows={5} placeholder="Plain and confident. Short sentences. No buzzwords." value={kit.voice} onChange={(event) => onChange({ ...kit, voice: event.target.value })} />
    </FormField>
  );
}

export function ProofEditor({ kit, onChange }: EditorProps) {
  return (
    <FormField label="Numbers and results" htmlFor="brand-proof" helperText="One per line, up to six. Ads only use numbers from here.">
      <Textarea id="brand-proof" rows={6} placeholder={"Cuts first response time by 40%\n2,000 teams use it"} value={kit.proof.join("\n")} onChange={(event) => onChange({ ...kit, proof: event.target.value.split("\n").map((line) => line.trimStart()).slice(0, 6) })} />
    </FormField>
  );
}

export function RulesEditor({ kit, onChange }: EditorProps) {
  return (
    <FormField label="Rules and facts" htmlFor="brand-rules" helperText="Legal lines are used word for word. Everything else guides the copy.">
      <Textarea id="brand-rules" rows={8} placeholder={"Required: \"Terms apply.\"\nWe can say: cuts reporting time in half.\nNever say: cheap, AI-powered."} value={kit.business.notes} onChange={(event) => setBusiness(kit, onChange, { notes: event.target.value.slice(0, 4000) })} />
    </FormField>
  );
}

const BLANK_QUOTE: KitQuote = { text: "", name: "", role: "", company: "" };

/** Quotes are added whole: an ad prints them word for word, so half a quote never reaches the kit. */
export function QuotesEditor({ kit, onChange }: EditorProps) {
  const quotes = kit.quotes ?? [];
  const [draft, setDraft] = useState<KitQuote>(BLANK_QUOTE);
  const [error, setError] = useState<{ field: "text" | "name"; message: string } | null>(null);
  const set = (patch: Partial<KitQuote>) => { setDraft((current) => ({ ...current, ...patch })); setError(null); };
  function add() {
    if (draft.text.trim().length < 20) return setError({ field: "text", message: "Use the whole quote, at least 20 characters." });
    if (!draft.name.trim() && !draft.company.trim()) return setError({ field: "name", message: "Say who said it: a person or a company." });
    onChange({ ...kit, quotes: [...quotes, ...asQuotes([draft])].slice(0, MAX_QUOTES) });
    setDraft(BLANK_QUOTE);
  }
  return (
    <div className="grid gap-ws-12">
      {quotes.length ? (
        <ul className="grid gap-ws-9">
          {quotes.map((quote, index) => (
            <li key={`${quote.text}-${index}`} className="flex items-start gap-ws-7">
              <div className="min-w-0 flex-1">
                <p className="typography-body-md">{`“${quote.text}”`}</p>
                <p className="typography-body-sm mt-ws-3 text-ws-static-subtle">{quoteByline(quote)}</p>
              </div>
              <IconButton type="button" icon={RemoveIcon} aria-label={`Remove the quote from ${quote.name || quote.company}`} size="sm" preset="ghost" variant="secondary" onClick={() => onChange({ ...kit, quotes: quotes.filter((_, at) => at !== index) })} />
            </li>
          ))}
        </ul>
      ) : null}
      {quotes.length < MAX_QUOTES ? (
        <form className="grid gap-ws-9" onSubmit={(event) => { event.preventDefault(); add(); }}>
          <FormField label="Quote" htmlFor="quote-text" helperText="Exactly as the customer said it." errorText={error?.field === "text" ? error.message : undefined}>
            <Textarea id="quote-text" rows={3} variant={error?.field === "text" ? "danger" : "primary"} value={draft.text} onChange={(event) => set({ text: event.target.value })} />
          </FormField>
          <FormField label="Name" htmlFor="quote-name" errorText={error?.field === "name" ? error.message : undefined}>
            <TextInput id="quote-name" variant={error?.field === "name" ? "danger" : "primary"} value={draft.name} onChange={(event) => set({ name: event.target.value })} />
          </FormField>
          <div className="grid grid-cols-2 gap-ws-7">
            <FormField label="Role" htmlFor="quote-role">
              <TextInput id="quote-role" value={draft.role} onChange={(event) => set({ role: event.target.value })} />
            </FormField>
            <FormField label="Company" htmlFor="quote-company">
              <TextInput id="quote-company" value={draft.company} onChange={(event) => set({ company: event.target.value })} />
            </FormField>
          </div>
          <Button type="submit" preset="border" variant="secondary" size="sm" className="justify-self-start">Add quote</Button>
        </form>
      ) : <p className="typography-body-sm text-ws-static-subtle">Four quotes is the most. Remove one to add another.</p>}
    </div>
  );
}
