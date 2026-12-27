"use client";

import { useReading } from "@/lib/welcome/reading";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { Button, InlineAlert, SegmentedControl } from "@wideset/react";
import { ReloadIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { AdPreview } from "@/components/ad-preview";
import { TypeChoice } from "@/components/ask/type-choice";
import { GenHaze } from "@/components/generated-card";
import { Hi, hi } from "@/components/hugeicon";
import { RefThumb } from "@/components/ref-thumb";
import { chooseType, isLive, leaveQueue, makePicked, offerAgain, pickLean, pickRef, pickTightness, runAgain, showAd } from "@/lib/ask/runs";
import type { RunMessage } from "@/lib/ask/store";
import { phaseAtLeast, type BuildPhase } from "@/lib/generate/build";
import { useCurrentSession, useSlotsById, type CanvasSlot } from "@/lib/generate/canvas-store";
import { openHere } from "@/lib/open-ad";
import { categoryText, type Category, type Lean } from "@/lib/radar/category";

const AgainIcon = hi(ReloadIcon);

/** What happens now, in words for the person. The ad furthest behind sets it, so the line only moves on. */
const STEPS: [BuildPhase, string][] = [
  ["review", "Checking the ads"],
  ["visual", "Making the pictures"],
  ["copy", "Writing the copy"],
  ["headline", "Writing headlines"],
  ["ground", "Choosing layouts and colors"],
];

function stepOf(slots: CanvasSlot[], picked: boolean): string {
  const open = slots.filter((slot) => slot.state === "building");
  return STEPS.find(([phase]) => open.every((slot) => phaseAtLeast(slot.phase, phase)))?.[1] ?? (picked ? "Reading the layout" : "Finding ads of this type");
}

/** One ad of a run, small: the haze while it is made, then the finished ad. A click opens it. */
function RunAd({ slot, order, message }: { slot: CanvasSlot; order: number; message: RunMessage }) {
  const reduce = useReducedMotion() ?? false;
  const { variant } = slot;
  const done = slot.state === "ready" && Boolean(variant);
  return (
    <Button
      type="button"
      preset="ghost"
      variant="secondary"
      className="ask-made"
      disabled={!done}
      aria-label={done ? `Open ad ${order + 1}: ${variant?.headline}` : `Ad ${order + 1} is being made`}
      style={{ aspectRatio: `${slot.width} / ${slot.height}` }}
      onClick={() => showAd(message, slot.id)}
    >
      {done && variant ? (
        <span aria-hidden><AdPreview variant={variant} size={slot} /></span>
      ) : null}
      <GenHaze shown={!done} order={order} still={reduce} />
    </Button>
  );
}

const LEAN_ITEMS: { value: Lean | "none"; label: string }[] = [{ value: "none", label: "Ignore them" }, { value: "follow", label: "Fit in" }, { value: "counter", label: "Stand out" }];

/** What the watched competitors do with this type of ad, and whether the new ones go along. */
function RunCategory({ category, lean, busy, onLean }: { category: Category; lean: Lean | null; busy: boolean; onLean: (lean: Lean | null) => void }) {
  const { crowded, longest } = category;
  return (
    <section aria-label="Your competitors" className="grid gap-ws-5">
      <div className="ask-text"><p className="font-medium">Your competitors</p></div>
      <p className="ask-text">{categoryText(category)}</p>
      {longest.length ? (
        <div className="grid gap-ws-4">
          <p className="text-[14px] leading-[20px] text-ws-muted">Running the longest, which hints that they work</p>
          <div className="flex gap-ws-4">
            {longest.map((ad) => (
              <Link key={ad.id} href={ad.href} title={`${ad.company}, ${ad.days} days`} aria-label={`The ${ad.company} ad, running ${ad.days} days`} className="ask-ref" onClick={(event) => {
                if (!(event.metaKey || event.ctrlKey || event.shiftKey) && openHere(`radar-${ad.id}`)) event.preventDefault();
              }}>
                <RefThumb src={ad.thumb} company={ad.company} className="size-full object-cover" />
              </Link>
            ))}
          </div>
        </div>
      ) : null}
      {crowded && lean !== "counter" ? <InlineAlert status="warning" orientation="vertical" persistent message={`${Math.round(crowded.share * 100)}% of these ads ${crowded.kind === "hook" ? "open with" : "use"} ${crowded.label}. One more may go unnoticed.`} /> : null}
      <SegmentedControl aria-label="Next to your competitors, these ads should" size="sm" className="self-start" value={lean ?? "none"} onValueChange={(value) => { if (!busy) onLean(value === "follow" || value === "counter" ? value : null); }}>
        {LEAN_ITEMS.map((item) => <SegmentedControl.Item key={item.value} value={item.value}>{item.label}</SegmentedControl.Item>)}
      </SegmentedControl>
    </section>
  );
}

/** The library ads a type may build on. Up to four are chosen, and one button makes the ads. */
function RunPick({ chat, message }: { chat: string; message: RunMessage }) {
  const { offer, run } = message;
  if (!offer) return <p className="ask-wait" role="status">Finding ads of this type</p>;
  const { refs, chosen, gaps, left, category } = offer;
  const busy = isLive(message.id);
  return (
    <>
      <div role="group" aria-label="Ads to build on" className="ask-offers">
        {refs.map((ref) => {
          const on = chosen.includes(ref.id);
          return (
            <Button key={ref.id} type="button" preset="ghost" variant="secondary" className="ask-offer" aria-pressed={on} aria-label={`The ${ref.company} ad, ${ref.layout.toLowerCase()}`} title={`${ref.company} · ${ref.layout}`} onClick={() => pickRef(chat, message.id, ref.id)}>
              <RefThumb src={ref.thumb} company={ref.company} className="size-full object-cover" />
              {on ? <span aria-hidden className="ask-chosen"><Hi icon={Tick02Icon} size={12} /></span> : null}
            </Button>
          );
        })}
      </div>
      <p className="ask-text">{chosen.length === 1 ? "All four ads follow this one and differ in what they say." : chosen.length ? `Each new ad follows one of these ${chosen.length}.` : "Choose at least one ad."}</p>
      <SegmentedControl aria-label="How close to stay to these ads" size="sm" className="self-start" value={run.tightness === "looser" ? "looser" : "match"} onValueChange={(value) => pickTightness(chat, message.id, value === "looser" ? "looser" : "match")}>
        <SegmentedControl.Item value="match">Close to them</SegmentedControl.Item>
        <SegmentedControl.Item value="looser">Inspired by them</SegmentedControl.Item>
      </SegmentedControl>
      {gaps.map((gap) => (
        <InlineAlert key={gap.need} status="info" orientation="vertical" persistent message={`${gap.text} Without it, these ads use another layout.`}>
          <InlineAlert.Action asChild><Link href={gap.href}>{gap.action}</Link></InlineAlert.Action>
        </InlineAlert>
      ))}
      {category ? <RunCategory category={category} lean={run.lean ?? null} busy={busy} onLean={(lean) => pickLean(chat, message.id, lean)} /> : null}
      <div className="flex flex-wrap items-center gap-ws-4">
        <Button type="button" size="sm" preset="filled" variant="primary" disabled={busy || !chosen.length || left < 1} onClick={() => makePicked(chat, message.id)}>Make 4 ads</Button>
        <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => offerAgain(chat, message.id)}>Show other ads</Button>
      </div>
      <p className="text-[14px] leading-[20px] text-ws-muted">{left > 0 ? `Uses 1 of your ${left} ${left === 1 ? "run" : "runs"} left today.` : "You have used all your runs for today. You can make more ads tomorrow."}</p>
    </>
  );
}

/** Four ads made in the chat: what they are, the ads as they appear, and one line that says how far they are. */
export function RunCard({ chat, message }: { chat: string; message: RunMessage }) {
  const slots = useSlotsById(message.ads);
  const reading = useReading();
  const session = useCurrentSession();
  const pathname = usePathname();
  const live = isLive(message.id);
  const ready = slots.filter((slot) => slot.state === "ready").length;
  const { state, refs } = message;
  const cut = !live && (state === "building" || state === "queued" || (state === "pick" && !message.offer));
  const sizes = slots.find((slot) => slot.variant?.formats)?.variant?.formats?.length ?? 1;
  const here = pathname === "/generated" && session === message.set;
  return (
    <div className="ask-answer">
      <div className="ask-text"><p>{message.note}</p></div>
      {refs.length && (!message.run.from || message.run.picked) ? (
        <div className="grid gap-ws-4">
          <p className="text-[14px] leading-[20px] text-ws-muted">Built on these ads from the library</p>
          <div className="flex gap-ws-4">
            {refs.map((ref) => {
              const link = ref.href ?? `/?ad=${encodeURIComponent(ref.id)}`;
              return (
                <Link key={ref.id} href={link} title={ref.company} aria-label={`The ${ref.company} ad`} className="ask-ref" onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  if (openHere(link.startsWith("/radar") ? `radar-${ref.id}` : ref.id)) event.preventDefault();
                }}>
                  <RefThumb src={ref.thumb} company={ref.company} className="size-full object-cover" />
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
      {message.house ? <p className="text-[14px] leading-[20px] text-ws-muted">In the look of your own ads</p> : null}
      {slots.length ? (
        <div className="ask-run">
          {slots.map((slot, index) => <RunAd key={slot.id} slot={slot} order={index} message={message} />)}
        </div>
      ) : null}
      {live && state === "building" ? <p className="ask-wait">{ready < slots.length ? `${stepOf(slots, Boolean(message.run.from))} · ${ready} of ${slots.length} ready` : "Finishing"}</p> : null}
      {live && state === "queued" ? <p className="ask-text">Next in line. It starts when the ads before it are done.</p> : null}
      {state === "type" ? (
        <>
          <TypeChoice onChoose={(archetypeNo) => chooseType(chat, message.id, archetypeNo)} />
          <p className="ask-text">Or drag an ad you like into this chat, and the new ones follow its layout.</p>
        </>
      ) : null}
      {state === "pick" && !cut ? <RunPick chat={chat} message={message} /> : null}
      {state === "done" && slots.length && sizes > 1 ? <p className="ask-text">Each ad comes in {sizes} sizes. Open one to see them all.</p> : null}
      {state === "waiting" ? <p className="ask-text">{reading.busy ? `${reading.host || "Your site"} is still being read. The ads start as soon as it is done.` : "Your brand is not filled in yet. The ads start as soon as you save it."}</p> : null}
      {cut ? <p className="ask-text">{ready ? `This was cut short after ${ready} of 4 ads.` : "This was cut short, or it runs in another tab."}</p> : null}
      {state === "done" && !slots.length ? <p className="ask-text">These ads are no longer kept in this browser.</p> : null}
      {message.text ? <p className="ask-text">{message.text}</p> : null}
      {state === "done" && message.fonts?.length ? (
        <InlineAlert status="info" orientation="vertical" persistent message={`${message.fonts.join(" and ")} has no font file here, so these ads use a similar font.`}>
          <InlineAlert.Action asChild><Link href="/brand?add=fonts">Upload the font</Link></InlineAlert.Action>
        </InlineAlert>
      ) : null}
      {state === "done" && message.noLogo ? (
        <InlineAlert status="info" orientation="vertical" persistent message="Your logo could not be loaded, so these ads show your name instead.">
          <InlineAlert.Action asChild><Link href="/brand?add=logo">Upload the logo</Link></InlineAlert.Action>
        </InlineAlert>
      ) : null}
      {live && state === "queued" ? <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => leaveQueue(chat, message.id)}>Cancel</Button> : null}
      {state === "waiting" && !reading.busy ? <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => runAgain(chat, message.id)}>Set up your brand</Button> : null}
      {cut || state === "failed" ? (
        <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => runAgain(chat, message.id)}>
          <Button.Icon icon={AgainIcon} />
          Try again
        </Button>
      ) : null}
      {state === "done" && slots.length && message.set && !here ? (
        <Button asChild size="sm" preset="border" variant="secondary" className="self-start"><Link href={`/generated?s=${message.set}`}>Open in Generated</Link></Button>
      ) : null}
    </div>
  );
}
