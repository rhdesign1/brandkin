"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Toast } from "@wideset/react";
import { useReading } from "@/lib/welcome/reading";

/** What the reader does, in the order it does it. The last one ends when the brand arrives. */
const STAGES = ["Opening the homepage", "Reading color, type, and the logo", "Photographing the page", "Opening pricing and product pages", "Working out what you sell and to whom"];
const ROUND = 2 * Math.PI * 6.5;

/**
 * In the app, for someone who finished the setup before their site was read: the app's own system message, in the
 * lower right corner of the page, says the site is still being read and that making ads waits for it. The setup itself
 * shows nothing of the reading. Once the brand is saved the message says so and goes after a moment; a site that could
 * not be read gets a way to try again. Every one of them can be closed.
 */
export function ReadingStatus() {
  const reading = useReading();
  const ready = Boolean(reading.kit);
  const failed = Boolean(reading.error) && !reading.busy && !ready;
  const state = ready ? "ready" : failed ? "failed" : "reading";
  /** The message the person closed. A later one, such as "read" after "still reading", shows again. */
  const [closed, setClosed] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!reading.saved) return setGone(false);
    const timer = window.setTimeout(() => setGone(true), 8000);
    return () => window.clearTimeout(timer);
  }, [reading.saved]);
  if (!reading.left || gone || closed === state || (!reading.busy && !failed && !ready)) return null;
  const site = reading.host || reading.kit?.name || "your site";
  // Each step fills its fifth of the ring: half of it when the step starts, the rest when the next one does.
  const done = (Math.max(0, STAGES.indexOf(reading.stage)) + 0.5) / STAGES.length;
  return (
    <div className="reading-status" data-state={state}>
      <Toast status={ready ? "success" : failed ? "error" : "neutral"} duration={0} onDismiss={() => setClosed(state)}>
        <Toast.Message>
          {ready ? `${site} is read. You can make ads now.` : failed ? `${site} could not be read.` : (
            <span className="reading-status-line">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" />
                <circle cx="8" cy="8" r="6.5" strokeDasharray={ROUND} strokeDashoffset={ROUND * (1 - done)} />
              </svg>
              Still reading {site}. Making ads opens when it is done.
            </span>
          )}
        </Toast.Message>
        {failed ? <Toast.Action asChild><Link href="/onboarding/next">Try again</Link></Toast.Action> : null}
      </Toast>
    </div>
  );
}
