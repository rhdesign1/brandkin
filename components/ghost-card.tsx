"use client";

import { useColumns } from "@/components/use-columns";

const RATIOS = [1, 4 / 5, 1.91];

export function GhostCard({ ratio }: { ratio: number }) {
  return <div className="bg-ws-static-background w-full rounded-ws-container-md" style={{ aspectRatio: ratio }} aria-hidden />;
}

export function GhostMasonry() {
  const [grid, columns] = useColumns();
  return (
    <div ref={grid} className="flex items-start gap-3" aria-hidden>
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
