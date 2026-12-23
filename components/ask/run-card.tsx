"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { Button } from "@wideset/react";
import { ReloadIcon } from "@hugeicons/core-free-icons";
import { AdFace } from "@/components/ad-face";
import { GenHaze } from "@/components/generated-card";
import { hi } from "@/components/hugeicon";
import { RefThumb } from "@/components/ref-thumb";
import { useStoredKit } from "@/components/use-brand-kit";
import { isLive, leaveQueue, runAgain, showAd } from "@/lib/ask/runs";
import type { RunMessage } from "@/lib/ask/store";
import { useBrandFonts } from "@/lib/brand-fonts";
import { cardLogo } from "@/lib/generate/ad-logo";
import { phaseAtLeast, type BuildPhase } from "@/lib/generate/build";
import { useCurrentSession, useSlotsById, type CanvasSlot } from "@/lib/generate/canvas-store";
import { drawnColors, fontFace, primaryButton } from "@/lib/generate/templates";
import { openHere } from "@/lib/open-ad";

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
  return STEPS.find(([phase]) => open.every((slot) => phaseAtLeast(slot.phase, phase)))?.[1] ?? (picked ? "Reading the layout" : "Finding ads that work");
}

/** One ad of a run, small: the haze while it is made, then the finished ad. A click opens it. */
function RunAd({ slot, order, message }: { slot: CanvasSlot; order: number; message: RunMessage }) {
  const kit = useStoredKit();
  const reduce = useReducedMotion() ?? false;
  const display = fontFace(kit, "display");
  const text = fontFace(kit, "text");
  useBrandFonts([display, text].filter((font) => font !== null));
  const { variant } = slot;
  const layout = variant?.layout ?? slot.layout ?? "stack";
  const colors = drawnColors(variant?.colors ?? slot.colors, kit, layout);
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
        <span aria-hidden className="absolute inset-0 text-left" style={{ background: colors.bg, color: colors.fg, containerType: "size" }}>
          <AdFace
            layout={layout}
            headline={variant.headline}
            body={variant.body}
            cta={variant.cta}
            colors={colors}
            logo={cardLogo(kit, slot.logoUrl)}
            image={variant.imageUrl || slot.imageUrl || null}
            icons={variant.icons}
            brand={kit?.name || ""}
            display={display}
            text={text}
            button={primaryButton(kit)}
            ratio={slot.width / slot.height}
            quoteBy={variant.quoteBy}
          />
        </span>
      ) : null}
      <GenHaze shown={!done} order={order} still={reduce} />
    </Button>
  );
}

/** Four ads made in the chat: what they are, the ads as they appear, and one line that says how far they are. */
export function RunCard({ chat, message }: { chat: string; message: RunMessage }) {
  const slots = useSlotsById(message.ads);
  const session = useCurrentSession();
  const pathname = usePathname();
  const live = isLive(message.id);
  const ready = slots.filter((slot) => slot.state === "ready").length;
  const { state, refs, winners } = message;
  const cut = !live && (state === "building" || state === "queued");
  const library = refs.length - winners;
  const from = !winners ? "Built on these ads from the library" : library > 0 ? `Built on ${winners} competitor ${winners === 1 ? "ad" : "ads"} that work and ${library} from the library` : "Built on competitor ads that work";
  const here = pathname === "/generated" && session === message.set;
  return (
    <div className="ask-answer">
      <div className="ask-text"><p>{message.note}</p></div>
      {refs.length && !message.run.from && !message.run.structure ? (
        <div className="grid gap-ws-4">
          <p className="text-[14px] leading-[20px] text-ws-muted">{from}</p>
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
      {slots.length ? (
        <div className="ask-run">
          {slots.map((slot, index) => <RunAd key={slot.id} slot={slot} order={index} message={message} />)}
        </div>
      ) : null}
      {live && state === "building" ? <p className="ask-wait">{ready < slots.length ? `${stepOf(slots, Boolean(message.run.structure || message.run.from))} · ${ready} of ${slots.length} ready` : "Finishing"}</p> : null}
      {live && state === "queued" ? <p className="ask-text">Next in line. It starts when the ads before it are done.</p> : null}
      {state === "waiting" ? <p className="ask-text">Your brand is not filled in yet. The ads start as soon as you save it.</p> : null}
      {cut ? <p className="ask-text">{ready ? `This was cut short after ${ready} of 4 ads.` : "This was cut short, or it runs in another tab."}</p> : null}
      {state === "done" && !slots.length ? <p className="ask-text">These ads are no longer kept in this browser.</p> : null}
      {message.text ? <p className="ask-text">{message.text}</p> : null}
      {live && state === "queued" ? <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => leaveQueue(chat, message.id)}>Cancel</Button> : null}
      {state === "waiting" ? <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => runAgain(chat, message.id)}>Set up your brand</Button> : null}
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
