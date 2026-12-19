"use client";

import { useEffect, useRef } from "react";
import { MARK_PATH } from "@/components/product-mark";

const ADS = [
  "008_claude-for-business.jpg",
  "013_attio.jpg",
  "021_voiceflow.jpg",
  "026_grammarly.jpg",
  "037_quartr.jpg",
  "053_clickup.jpg",
  "067_pleo.jpg",
  "069_productboard.jpg",
  "072_attio.jpg",
  "076_granola.jpg",
  "083_granola.jpg",
  "088_posthog.jpg",
  "091_lovable.jpg",
  "097_granola.jpg",
  "125_frontify.jpg",
  "132_tines.jpg",
  "156_clay.jpg",
  "164_ramp.jpg",
  "174_superside.jpg",
  "181_airwallex.jpg",
  "326_deel.jpg",
  "361_lovable.jpg",
  "536_tines.jpg",
  "566_attio.jpg",
  "668_intercom.jpg",
  "772_airops.jpg",
  "946_beehiiv.jpg",
];

/** Figma 32:2: 200px columns, 20px apart, the first one half off the left edge, each starting at its own height. */
const COLUMN_STARTS = [-60, -140, -20, -100, -60];

function columnAds(column: number): string[] {
  const start = (column * 5) % ADS.length;
  const sequence = [...ADS.slice(start), ...ADS.slice(0, start)];
  return [...sequence, ...sequence];
}

/** How long a tile stays on its Adkin side once the pointer has passed over it. */
const HOLD_MS = 1300;
/** Tiles around the pointer turn too, a beat later, so the turn spreads like a wake. */
const RING = [0, 60, 120, 180, 240, 300].map((degrees) => (degrees * Math.PI) / 180);

function Back() {
  return (
    <span className="auth-tile-back">
      <span className="auth-tile-upright">
      <svg viewBox="40 40 463 417" fill="currentColor" className="auth-tile-mark">
        <g transform="translate(0 497) scale(0.1 -0.1)">
          <path d={MARK_PATH} />
        </g>
      </svg>
      </span>
    </span>
  );
}

/** Vertical moving columns of ads for the auth screens (Figma 32:2). The files are static, not library media. Passing over a tile turns it to the Adkin side. */
export function AuthCollage() {
  const wall = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = wall.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    let frame = 0;
    let last: { x: number; y: number } | null = null;

    function turn(tile: Element | null | undefined, delay: number) {
      if (!tile || !node?.contains(tile)) return;
      const existing = timers.get(tile);
      if (existing) clearTimeout(existing);
      const start = () => {
        tile.classList.add("turned");
        timers.set(tile, setTimeout(() => {
          tile.classList.remove("turned");
          timers.delete(tile);
        }, HOLD_MS));
      };
      if (delay) timers.set(tile, setTimeout(start, delay));
      else start();
    }

    function tileAt(x: number, y: number) {
      return document.elementFromPoint(x, y)?.closest(".auth-tile");
    }

    function onMove(event: PointerEvent) {
      last = { x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!last) return;
        const { x, y } = last;
        const center = tileAt(x, y);
        if (!center || center.classList.contains("turned")) {
          if (center) turn(center, 0);
          return;
        }
        turn(center, 0);
        RING.forEach((angle, index) => turn(tileAt(x + Math.cos(angle) * 150, y + Math.sin(angle) * 150), 90 + index * 25));
      });
    }

    node.addEventListener("pointermove", onMove);
    return () => {
      node.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  return (
    <div ref={wall} className="auth-wall" aria-hidden="true">
      <div className="auth-wall-cols">
        {COLUMN_STARTS.map((top, column) => (
          <div key={column} className="auth-wall-col" style={{ marginTop: top }}>
            <div className={column % 2 === 0 ? "auth-wall-track" : "auth-wall-track reverse"}>
              {columnAds(column).map((file, index) => (
                <span key={`${column}-${index}`} className="auth-tile">
                  <span className="auth-tile-inner">
                    <span className="auth-tile-front">
                      <img src={`/auth-collage/${file}`} alt="" />
                    </span>
                    <Back />
                  </span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
