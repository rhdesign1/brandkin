"use client";

import { useLayoutEffect, useState } from "react";

/**
 * How many columns of ads fit in a space this wide. The steps are the old window steps (640, 1024, 1280, 1536) less the
 * room the open sidebar takes, so a page with nothing open beside it looks as it did.
 */
export function columnsFor(width: number): number {
  if (width >= 1292) return 6;
  if (width >= 1036) return 5;
  if (width >= 780) return 4;
  if (width >= 540) return 3;
  return 2;
}

/**
 * Columns counted from the grid's own width, not the window's: the filters on the left and the chat on the right both
 * take room from it. Give the first value to the grid's element as its `ref`.
 */
export function useColumns(): [(node: HTMLElement | null) => void, number] {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [count, setCount] = useState(5);
  useLayoutEffect(() => {
    if (!node) return;
    const measure = () => setCount(columnsFor(node.getBoundingClientRect().width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, count];
}
