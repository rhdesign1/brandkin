"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Hi } from "@/components/hugeicon";
import { useReading } from "@/lib/welcome/reading";

/** What the reader does, in the order it does it. The last one ends when the brand arrives. */
const STAGES = ["Opening the homepage", "Reading color, type, and the logo", "Photographing the page", "Opening pricing and product pages", "Working out what you sell and to whom"];
const ROUND = 2 * Math.PI * 6.5;

/**
 * In the app, for someone who finished the setup before their site was read: a dark pill in the corner of the page says
 * the site is still being read and that making ads waits for it. The setup itself shows nothing of the reading. Once
 * the brand is saved the pill says so for a moment and goes; a site that could not be read gets a way to try again.
 */
export function ReadingStatus() {
  const reading = useReading();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!reading.saved) return setGone(false);
    const timer = window.setTimeout(() => setGone(true), 6000);
    return () => window.clearTimeout(timer);
  }, [reading.saved]);
  const ready = Boolean(reading.kit);
  const failed = Boolean(reading.error) && !reading.busy && !ready;
  if (!reading.left || gone || (!reading.busy && !failed && !ready)) return null;
  const site = reading.host || reading.kit?.name || "your site";
  // Each step fills its fifth of the ring: half of it when the step starts, the rest when the next one does.
  const done = (Math.max(0, STAGES.indexOf(reading.stage)) + 0.5) / STAGES.length;
  return (
    <div className="reading-status" role="status" data-state={ready ? "ready" : failed ? "failed" : "reading"}>
      {ready ? <Hi icon={Tick02Icon} size={16} /> : failed ? <Hi icon={Alert02Icon} size={16} /> : (
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" />
          <circle cx="8" cy="8" r="6.5" strokeDasharray={ROUND} strokeDashoffset={ROUND * (1 - done)} />
        </svg>
      )}
      <p>
        <b>{ready ? `${site} is read` : failed ? `${site} could not be read` : `Still reading ${site}`}</b>
        {failed ? null : <span>{ready ? "You can make ads now." : "Making ads opens when it is done."}</span>}
      </p>
      {failed ? <Link href="/onboarding/next">Try again</Link> : null}
    </div>
  );
}
