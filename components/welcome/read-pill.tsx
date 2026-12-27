"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert02Icon, Loading03Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Hi } from "@/components/hugeicon";
import { useReading, type Reading } from "@/lib/welcome/reading";

/** What the reader does, in the order it does it. The last one ends when the brand arrives. */
const STAGES = ["Opening the homepage", "Reading color, type, and the logo", "Photographing the page", "Opening pricing and product pages", "Working out what you sell and to whom"];

/**
 * The site being read, at the foot of the page: whose site, what the reader is doing now, how far along it is, and the
 * colours it has found so far.
 */
export function ReadPill({ reading, note }: { reading: Reading; /** What to say once it is read. */ note?: string }) {
  const ready = Boolean(reading.kit);
  const failed = Boolean(reading.error) && !reading.busy && !ready;
  const at = ready ? STAGES.length : Math.max(0, STAGES.indexOf(reading.stage));
  const colors = (reading.kit?.colors ?? reading.found.colors ?? []).slice(0, 5);
  const logo = reading.kit?.logo ?? reading.found.logo;
  const mark = logo?.icon || logo?.primary || null;
  return (
    <section className="welcome-pill" aria-label="Your website" data-state={ready ? "ready" : failed ? "failed" : "reading"}>
      <span className="welcome-pill-mark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {mark ? <img src={mark} alt="" /> : ready ? <Hi icon={Tick02Icon} size={16} /> : failed ? <Hi icon={Alert02Icon} size={16} /> : <Hi icon={Loading03Icon} size={16} className="motion-safe:animate-spin" />}
      </span>
      <p className="min-w-0" aria-live="polite">
        <b>{reading.host || reading.kit?.name || "Your site"}</b>
        <span>{ready ? note ?? "Read" : failed ? "Could not be read" : reading.stage}</span>
      </p>
      {colors.length ? <span className="welcome-pill-found" aria-hidden="true">{colors.map((color, index) => <i key={`${color.hex}${index}`} style={{ background: color.hex }} />)}</span> : null}
      {failed ? <Link href="/onboarding/next" className="welcome-pill-link">Try again</Link> : <ol className="welcome-pill-steps" aria-hidden="true">{STAGES.map((label, index) => <li key={label} data-state={index < at ? "done" : index === at ? "now" : "later"} />)}</ol>}
    </section>
  );
}

/**
 * In the app, for someone who finished the setup before their site was read: the reading goes on here, and making ads
 * waits for it. Once the brand is saved the pill says so for a moment and goes.
 */
export function AppReadPill() {
  const reading = useReading();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!reading.saved) return setGone(false);
    const timer = window.setTimeout(() => setGone(true), 6000);
    return () => window.clearTimeout(timer);
  }, [reading.saved]);
  if (!reading.left || gone || (!reading.busy && !reading.error && !reading.kit)) return null;
  return <div className="welcome"><ReadPill reading={reading} note="Read. You can make ads now." /></div>;
}
