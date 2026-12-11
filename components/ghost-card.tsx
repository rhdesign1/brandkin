"use client";

import { useSyncExternalStore } from "react";

const RATIOS = [1, 4 / 5, 1.91];

function columnCount(width: number): number {
  if (width >= 1536) return 6;
  if (width >= 1280) return 5;
  if (width >= 1024) return 4;
  if (width >= 640) return 3;
  return 2;
}

function useColumnCount(): number {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("resize", onChange);
      return () => window.removeEventListener("resize", onChange);
    },
    () => columnCount(window.innerWidth),
    () => 5,
  );
}

export function GhostCard({ ratio }: { ratio: number }) {
  return <div className="bg-ws-static-background w-full rounded-ws-container-md" style={{ aspectRatio: ratio }} aria-hidden />;
}

export function GhostMasonry() {
  const columns = useColumnCount();
  return (
    <div className="flex items-start gap-3" aria-hidden>
      {Array.from({ length: columns }, (_, column) => (
        <div key={column} className="flex min-w-0 flex-1 flex-col gap-3">
          {RATIOS.map((ratio, index) => (
            <GhostCard key={ratio} ratio={RATIOS[(column + index) % RATIOS.length]} />
          ))}
        </div>
      ))}
    </div>
  );
}
