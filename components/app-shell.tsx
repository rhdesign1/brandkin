"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { ProductMark } from "@/components/product-mark";
import type { BrandKit } from "@/lib/generate/types";

export type SetupStep = { label: string; state: "done" | "on" | "idle" };
export type ShellBrand = { name: string; detail: string; mark?: string };

function readBrand(): ShellBrand {
  try {
    const kit = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
    if (kit?.name) {
      const detail = kit.website ? kit.website.replace(/^https?:\/\//, "").replace(/\/$/, "") : "Saved kit";
      return { name: kit.name, detail, mark: kit.name.slice(0, 1).toUpperCase() };
    }
  } catch {
    // A missing kit is the empty switcher.
  }
  return { name: "New brand", detail: "No source yet" };
}

function Logo({ wide }: { wide: boolean }) {
  return (
    <Link href="/" className={wide ? "flex h-10 items-center gap-2.5 px-1" : "grid size-10 place-items-center"} aria-label="Adkin">
      <ProductMark />
      {wide ? <span className="text-[16px] font-medium tracking-[-0.015em]">Adkin</span> : null}
    </Link>
  );
}

function useBrand(brand?: ShellBrand | null): ShellBrand {
  const [saved, setSaved] = useState<ShellBrand>({ name: "New brand", detail: "No source yet" });
  useEffect(() => { if (!brand) setSaved(readBrand()); }, [brand]);
  return brand ?? saved;
}

function countLabel(count: number, compact: boolean): string {
  if (!compact || count < 1000) return String(count);
  return `${Math.floor(count / 1000)}k+`;
}

function NavIcon({ name }: { name: "library" | "inbox" | "kit" | "tag" }) {
  const common = { viewBox: "0 0 24 24", className: "size-4", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "library") return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>;
  if (name === "inbox") return <svg {...common}><path d="M3.5 13.5h5l1.5 2.5h4l1.5-2.5h5" /><path d="M5.5 5.5h13l2 8v4.5a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 3.5 18v-4.5z" /></svg>;
  if (name === "tag") return <svg {...common}><path d="M4 12V5.5A1.5 1.5 0 0 1 5.5 4H12l8 8-7.5 7.5z" /><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="8.5" /><circle cx="8.5" cy="10" r="1.2" /><circle cx="12" cy="7.5" r="1.2" /><circle cx="15.5" cy="10" r="1.2" /><path d="M12 20.5c-1.5 0-2-1-2-2s1-1.8 2.2-1.8" /></svg>;
}

export function AppShell({
  active,
  crumb,
  actions,
  setup,
  brand,
  rail,
  children,
  admin = false,
  pending = null,
  clerk = false,
}: {
  active?: "library" | "inbox" | "kit" | "tag" | "account";
  crumb: ReactNode;
  actions?: ReactNode;
  setup?: SetupStep[];
  brand?: ShellBrand | null;
  rail?: ReactNode;
  children: ReactNode;
  admin?: boolean;
  pending?: number | null;
  clerk?: boolean;
}) {
  const wide = Boolean(setup?.length);
  const current = useBrand(brand);
  const links: { href: string; label: string; id: "library" | "inbox" | "kit" | "tag"; show: boolean }[] = [
    { href: "/", label: "Library", id: "library", show: true },
    { href: "/inbox", label: "Inbox", id: "inbox", show: admin },
    { href: "/onboarding", label: "Brand kit", id: "kit", show: true },
    { href: "/tag", label: "Tag", id: "tag", show: admin },
  ];
  return (
    <div className="app-frame">
      <aside className="app-side" data-wide={wide ? "" : undefined}>
        <Logo wide={wide} />
        {rail && !wide ? <div className="mt-3 flex w-full shrink-0 flex-col items-center gap-1">{rail}</div> : null}
        <nav className={wide ? "mt-4 flex flex-col gap-0.5" : `flex shrink-0 flex-col items-center gap-1.5 ${rail ? "mt-3 border-t border-[#ebebeb] pt-3" : "mt-3"}`}>
          {links.filter((item) => item.show).map((item) => (
            <Link key={item.href} href={item.href} data-on={active === item.id} aria-label={item.label} title={item.label} className={wide ? "flex h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-[#262626] hover:bg-[#efefef] data-[on=true]:bg-[#efefef] data-[on=true]:font-medium data-[on=true]:text-[#0a0a0a]" : "relative grid size-[34px] shrink-0 place-items-center rounded-lg text-[#525252] hover:bg-[#efefef] data-[on=true]:bg-[#efefef] data-[on=true]:text-[#0a0a0a]"}>
              <span className="text-[#525252]"><NavIcon name={item.id} /></span>
              {wide ? item.label : null}
              {item.id === "inbox" && pending ? (
                <span className={wide ? "ml-auto text-xs text-[#737373]" : "pointer-events-none absolute top-0 right-0 z-10 inline-flex h-4 min-w-4 translate-x-1/4 -translate-y-1/4 items-center justify-center rounded-full bg-[#0a0a0a] px-1 text-[9px] leading-none font-semibold whitespace-nowrap text-white"}>{countLabel(pending, !wide)}</span>
              ) : null}
            </Link>
          ))}
        </nav>
        {setup?.length ? (
          <>
            <p className="mt-5 mb-1.5 px-2.5 text-xs font-medium text-[#8a8a8a]">Setup</p>
            <div className="flex flex-col">
              {setup.map((step) => (
                <div key={step.label} data-state={step.state} className="flex h-[30px] items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] text-[#a3a3a3] data-[state=done]:text-[#525252] data-[state=on]:bg-[#efefef] data-[state=on]:font-medium data-[state=on]:text-[#0a0a0a]">
                  <span className="grid size-4 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_#d4d4d4] data-[state=done]:bg-[#0a0a0a] data-[state=done]:shadow-none data-[state=on]:shadow-[inset_0_0_0_1.5px_#0a0a0a]" data-state={step.state}>
                    {step.state === "done" ? (
                      <svg viewBox="0 0 24 24" className="size-2.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                    ) : step.state === "on" ? <span className="size-1.5 rounded-full bg-[#0a0a0a]" /> : null}
                  </span>
                  {step.label}
                </div>
              ))}
            </div>
          </>
        ) : null}
        <div className={wide ? "mt-auto flex items-center gap-2.5 rounded-[10px] px-1.5 py-2" : "mt-auto flex shrink-0 flex-col items-center gap-2 border-t border-[#ebebeb] pt-3 pb-1"}>
          {wide ? null : admin ? <Link href="/account" aria-label="Account settings" title="Account settings" className="grid size-[34px] place-items-center rounded-lg text-[#8a8a8a] hover:bg-[#efefef]"><svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21" /></svg></Link> : null}
          {clerk ? (
            <UserButton appearance={{ elements: { avatarBox: "size-7" } }} />
          ) : wide ? (
            <Link href="/sign-in" className="text-sm font-medium underline decoration-[#d4d4d4] underline-offset-[3px]">Sign in</Link>
          ) : (
            <Link href="/sign-in" aria-label="Account" title={current.name === "New brand" ? "Account" : `${current.name} · ${current.detail}`} className="grid size-[34px] place-items-center rounded-lg text-[#525252] hover:bg-[#efefef]">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.2" /><path d="M5.5 19.2a6.8 6.8 0 0 1 13 0" /></svg>
            </Link>
          )}
          {wide ? (
            <span className="min-w-0 flex-1 truncate text-sm font-medium" title={current.name === "New brand" ? undefined : `${current.name} · ${current.detail}`}>
              {current.name === "New brand" ? "" : current.name}
            </span>
          ) : null}
          {wide && admin ? <Link href="/account" aria-label="Account settings" className="text-[#8a8a8a]"><svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21" /></svg></Link> : null}
        </div>
      </aside>
      <div className="app-main">
        <div className="app-bar">
          <div className="flex items-center gap-2 text-[13px] text-[#737373]">{crumb}</div>
          <div className="flex-1" />
          <div className="flex items-center gap-2">{actions}</div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      </div>
    </div>
  );
}

export function LibraryCrumb() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    try {
      const kit = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
      if (kit?.name) setName(kit.name);
    } catch {
      setName(null);
    }
  }, []);
  return <Crumb items={name ? [name, "Library"] : ["Library"]} />;
}

export function Crumb({ items }: { items: string[] }) {
  return (
    <>
      {items.map((item, index) => (
        <span key={`${item}-${index}`} className="flex items-center gap-2">
          {index > 0 ? <svg viewBox="0 0 24 24" className="size-3 text-[#c4c4c4]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg> : null}
          <span className={index === items.length - 1 ? "font-medium text-[#0a0a0a]" : undefined}>{item}</span>
        </span>
      ))}
    </>
  );
}
