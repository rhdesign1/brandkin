"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Images, Inbox, Plus, SlidersHorizontal, Tags, UserRound } from "lucide-react";
import { FACET_ICON, ICON_STROKE } from "@/components/facet-icons";
import { ProductMark } from "@/components/product-mark";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, Tooltip, TooltipContent, TooltipTrigger, buttonVariants } from "@/components/primitives";
import { RailAccount } from "@/components/rail-account";
import { cn } from "@/lib/utils";

export type RailGroup = { id: string; label: string; count: number };

const NAV = [
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/tag", label: "Tag", icon: Tags },
  { href: "/ads/new", label: "Add ad", icon: Plus },
  { href: "/account", label: "Account", icon: UserRound },
] as const;

export function FilterRail({
  groups,
  children,
  pending,
  clerk,
  admin = false,
}: {
  groups: RailGroup[];
  children: ReactNode;
  pending: number | null;
  clerk: boolean;
  admin?: boolean;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const open = Boolean(pinned || hover);
  const pathname = usePathname();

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

  const nav = (list: boolean) => {
    const entries = list
      ? [{ href: "/", label: "Library", icon: Images }, ...(admin ? NAV : [])]
      : (admin ? NAV : []);
    return (
    <nav
      className={list ? "flex flex-col gap-1 px-2 py-2" : "flex flex-col items-center gap-1"}
      onMouseEnter={() => { if (!list) setHover(null); }}
    >
      {entries.map((item) => {
        const Icon = item.icon;
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const control = (
          <Link
            href={item.href}
            aria-label={item.label}
            data-on={active}
            className={cn(
              list
                ? "flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted data-[on=true]:bg-muted"
                : "relative grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground data-[on=true]:bg-muted data-[on=true]:text-foreground",
            )}
          >
            <Icon className="size-4" strokeWidth={ICON_STROKE} />
            {list ? item.label : null}
            {item.href === "/inbox" && pending ? (
              <span className={cn(
                "grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-semibold text-brand-foreground",
                list ? "ml-auto" : "absolute top-0.5 right-0.5",
              )}>
                {pending}
              </span>
            ) : null}
          </Link>
        );
        if (list) return <div key={item.href}>{control}</div>;
        return (
          <Tooltip key={item.href}>
            <TooltipTrigger render={control} />
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
    );
  };

  const account = clerk ? <RailAccount /> : (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link href="/sign-in" aria-label="Preview" className="grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground" />
        }
      >
        <UserRound className="size-4" strokeWidth={ICON_STROKE} />
      </TooltipTrigger>
      <TooltipContent side="right">Preview</TooltipContent>
    </Tooltip>
  );

  return (
    <>
      <aside
        className="fixed top-0 bottom-0 left-0 z-40 hidden md:block"
        onMouseLeave={() => setHover(null)}
      >
        <div className="relative z-10 flex h-full w-14 flex-col items-center gap-1 border-r border-border bg-background py-3">
          <Link href="/" aria-label="Adkin" className="mb-2 grid size-8 place-items-center text-foreground">
            <ProductMark className="h-7 w-[31px]" />
          </Link>
          <div className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-auto">
            {groups.map((group) => {
              const Icon = FACET_ICON[group.id] ?? SlidersHorizontal;
              const active = pinned === group.id || hover === group.id;
              return (
                <Tooltip key={group.id}>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-label={group.label}
                        aria-expanded={open && active}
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
                      />
                    }
                  >
                    <Icon className="size-4" strokeWidth={ICON_STROKE} />
                    {group.count > 0 ? (
                      <span className="absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground">
                        {group.count}
                      </span>
                    ) : null}
                  </TooltipTrigger>
                  <TooltipContent side="right">{group.label}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
          <div className="mt-2 flex flex-col items-center gap-1 border-t border-border pt-2">
            {nav(false)}
            {account}
          </div>
        </div>
        <div
          className={cn(
            "absolute top-0 bottom-0 left-14 w-80 overflow-auto border-r border-border bg-background shadow-xl transition-transform duration-200 ease-out motion-reduce:transition-none",
            open ? "translate-x-0" : "pointer-events-none -translate-x-[calc(100%+3.5rem)]",
          )}
        >
          {children}
        </div>
      </aside>
      <div className="md:hidden">
        <Sheet>
          <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "fixed bottom-20 left-3 z-30 rounded-full shadow-lg")}>
            Menu
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[78vh] overflow-auto rounded-t-2xl">
            <SheetHeader>
              <SheetTitle>Adkin</SheetTitle>
            </SheetHeader>
            {nav(true)}
            <div className="px-3 pb-3">{account}</div>
            {children}
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

export function PageRail({ pending, clerk }: { pending: number | null; clerk: boolean }) {
  return <FilterRail groups={[]} pending={pending} clerk={clerk}><div /></FilterRail>;
}
