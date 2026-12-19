"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

const GAP = 12;
const OVERSCAN = 900;

/** Renders the slice of a masonry column that is near the scrollport. Spacers keep the column height. */
export function VirtualColumn<T>({
  items,
  ratioOf,
  render,
}: {
  items: T[];
  ratioOf: (item: T) => number;
  render: (item: T, index: number) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [range, setRange] = useState({ start: 0, end: 8, padTop: 0, padBottom: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => setWidth(el.clientWidth);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const metrics = useMemo(() => {
    const heights = items.map((item) => {
      const ratio = Math.max(0.25, ratioOf(item));
      return (width || 240) / ratio;
    });
    const tops: number[] = [];
    let y = 0;
    for (let index = 0; index < heights.length; index += 1) {
      tops.push(y);
      y += heights[index] + (index < heights.length - 1 ? GAP : 0);
    }
    return { heights, tops, total: y };
  }, [items, ratioOf, width]);

  useEffect(() => {
    const column = ref.current;
    const root = column?.closest(".overflow-auto") as HTMLElement | null;
    if (!column || !root || !metrics.tops.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rootRect = root.getBoundingClientRect();
      const colRect = column.getBoundingClientRect();
      const origin = colRect.top - rootRect.top + root.scrollTop;
      const viewTop = root.scrollTop - OVERSCAN - origin;
      const viewBottom = root.scrollTop + root.clientHeight + OVERSCAN - origin;
      let start = 0;
      while (start < metrics.tops.length && metrics.tops[start] + metrics.heights[start] < viewTop) start += 1;
      let end = start;
      while (end < metrics.tops.length && metrics.tops[end] < viewBottom) end += 1;
      if (end === start) end = Math.min(metrics.tops.length, start + 1);
      const padTop = start <= 0 ? 0 : metrics.tops[start];
      const last = end - 1;
      const consumed = last < 0 ? 0 : metrics.tops[last] + metrics.heights[last];
      const padBottom = Math.max(0, metrics.total - consumed);
      setRange((prev) => (
        prev.start === start && prev.end === end && prev.padTop === padTop && prev.padBottom === padBottom
          ? prev
          : { start, end, padTop, padBottom }
      ));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      root.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [metrics]);

  const slice = items.slice(range.start, range.end);
  return (
    <div ref={ref} className="flex min-w-0 flex-1 flex-col">
      {range.padTop > 0 ? <div style={{ height: range.padTop }} /> : null}
      <div className="flex flex-col gap-3">
        {slice.map((item, index) => render(item, range.start + index))}
      </div>
      {range.padBottom > 0 ? <div style={{ height: range.padBottom }} /> : null}
    </div>
  );
}
