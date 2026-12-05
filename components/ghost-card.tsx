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
  return (
    <div className="card-shimmer relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: ratio }} aria-hidden>
      <div className="absolute inset-x-3 bottom-3 flex items-center gap-2">
        <span className="size-5 rounded-full bg-foreground/10" />
        <span className="h-2 w-16 rounded-full bg-foreground/10" />
      </div>
    </div>
  );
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
