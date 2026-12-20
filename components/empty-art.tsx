"use client";

import { useEffect, useRef } from "react";
import { Basket, Dish, Drawer, Plug, Sieve } from "@lucasmarkes/hairline/react";
import { HL } from "@/lib/hairline/kernel";
import { bookmarks, type HairlineFigure } from "@/lib/hairline/bookmarks";

/**
 * The drawing above an empty state: an isometric line figure that answers the
 * pointer (Hairline). Colours come from the Wideset tokens through the
 * `.adkin-hairline` class in globals.css, so dark mode follows on its own.
 */
export type EmptyArtName = "bookmarks" | "sieve" | "dish" | "plug" | "basket" | "drawer";

const LABELS: Record<EmptyArtName, string> = {
  bookmarks: "An empty tray of bookmark dividers",
  sieve: "Stacked sieves with bare meshes",
  dish: "A dish antenna scanning for signals",
  plug: "A plug that does not reach its socket",
  basket: "An empty wire basket",
  drawer: "A cabinet of empty drawers",
};

/** Mounts one of Adkin's own figures, drawn with the hairline-create skill, the way the package mounts its own. */
function OwnFigure({ figure, label }: { figure: HairlineFigure; label: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = host.current;
    if (!stage) return;
    HL.inject(document);
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage) as SVGSVGElement;
    const read = { textContent: null as string | null };
    const handle = figure.mount({ stage, svg, read }, figure.range[1]);
    return () => {
      handle.destroy();
      svg.remove();
    };
  }, [figure]);

  return <div ref={host} data-hairline={figure.name} role="img" aria-label={label} className="aspect-5/4 w-full" />;
}

export function EmptyArt({ name, busy = false }: { name: EmptyArtName; busy?: boolean }) {
  const label = LABELS[name];
  const props = { "aria-label": label, play: busy, className: "w-full" };
  return (
    <div className="adkin-hairline w-full max-w-2xs">
      {name === "bookmarks" ? <OwnFigure figure={bookmarks} label={label} />
        : name === "sieve" ? <Sieve {...props} />
        : name === "dish" ? <Dish {...props} />
        : name === "plug" ? <Plug {...props} />
        : name === "basket" ? <Basket {...props} />
        : <Drawer {...props} />}
    </div>
  );
}
