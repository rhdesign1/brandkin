"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Bookmark,
  Building2,
  Eye,
  LayoutGrid,
  Monitor,
  RectangleHorizontal,
  Search,
  SlidersHorizontal,
  Type,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, buttonVariants } from "@/components/primitives";
import { cn } from "@/lib/utils";

export type RailGroup = { id: string; label: string; count: number };

const ICONS = {
  search: Search,
  platform: Monitor,
  format: RectangleHorizontal,
  archetype: LayoutGrid,
  hook_type: Type,
  industry_code: Building2,
  visual_tags: Eye,
  saved: Bookmark,
  more: SlidersHorizontal,
} as const;

export function FilterRail({ groups, children }: { groups: RailGroup[]; children: ReactNode }) {
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const open = Boolean(pinned || hover);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPinned(null);
        setHover(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function focusGroup(id: string) {
    document.getElementById(`filter-${id}`)?.scrollIntoView({ block: "start" });
  }

  return (
    <>
      <aside
        className="fixed top-0 bottom-0 left-0 z-40 hidden md:flex"
        onMouseEnter={() => setHover((current) => current ?? "platform")}
        onMouseLeave={() => setHover(null)}
      >
        <div className="flex w-14 flex-col items-center gap-1 border-r border-border bg-background py-3">
          {groups.map((group) => {
            const Icon = ICONS[group.id as keyof typeof ICONS] ?? SlidersHorizontal;
            const active = pinned === group.id || hover === group.id;
            return (
              <button
                key={group.id}
                type="button"
                aria-label={group.label}
                aria-expanded={open && (pinned === group.id || hover === group.id)}
                title={group.label}
                className={cn(
                  "relative grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground",
                  active && "bg-muted text-foreground",
                  group.count > 0 && "text-foreground",
                )}
                onMouseEnter={() => {
                  setHover(group.id);
                  if (open) focusGroup(group.id);
                }}
                onClick={() => {
                  setPinned((current) => (current === group.id ? null : group.id));
                  setHover(group.id);
                  focusGroup(group.id);
                }}
              >
                <Icon className="size-4" />
                {group.count > 0 ? (
                  <span className="absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground">
                    {group.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div
          className={cn(
            "h-full overflow-hidden border-r border-border bg-background shadow-xl transition-[width] duration-300 ease-out",
            open ? "w-80" : "w-0 border-transparent shadow-none",
          )}
        >
          <div className="h-full w-80 overflow-auto">{children}</div>
        </div>
      </aside>
      <div className="md:hidden">
        <Sheet>
          <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "fixed bottom-20 left-3 z-30 rounded-full shadow-lg")}>
            Filters
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[78vh] overflow-auto rounded-t-2xl">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
            </SheetHeader>
            {children}
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
