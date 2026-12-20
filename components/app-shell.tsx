"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AiMagicIcon, Bookmark01Icon, Home01Icon, InboxIcon, LibraryIcon, Radar01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Breadcrumbs, IconButton, StatusBadge, Tooltip } from "@wideset/react";
import { Hi, hi } from "@/components/hugeicon";
import { AccountMenu, ClerkAccount, SignInControl, type AccountProfile } from "@/components/account-menu";
import { ProductMark } from "@/components/product-mark";
import type { BrandKit } from "@/lib/generate/types";
import { syncSaved } from "@/lib/shortlist";
import { useCanvasSlots } from "@/lib/generate/canvas-store";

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
      {wide ? <span className="text-[16px] leading-[24px] font-semibold tracking-[-0.24px]">Adkin</span> : null}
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

const InboxSlot = hi(InboxIcon);
const SavedSlot = hi(Bookmark01Icon);
const GeneratedSlot = hi(AiMagicIcon);
const RadarSlot = hi(Radar01Icon);
const LibrarySlot = hi(LibraryIcon);
const HomeSlot = hi(Home01Icon);

/** Ads generated this session: live slots from the canvas, or what the session kept on a page without the composer. */
function useGeneratedCount(): number {
  const slots = useCanvasSlots();
  const [kept, setKept] = useState(0);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("brandkin.canvas") || "[]") as unknown[];
      setKept(Array.isArray(saved) ? saved.length : 0);
    } catch {
      setKept(0);
    }
  }, [slots]);
  return Math.max(slots.length, kept);
}

function CountBadge({ count, compact, corner }: { count: number; compact: boolean; corner?: boolean }) {
  return (
    <StatusBadge size="sm" shape="rounded" emphasis="high" color="neutral" className={corner ? "pointer-events-none absolute top-0 right-0 z-10 translate-x-1/4 -translate-y-1/4" : "ml-auto"}>
      {countLabel(count, compact)}
    </StatusBadge>
  );
}

function IconTip({ label, icon, href, active, badge }: { label: string; icon: typeof InboxSlot; href: string; active: boolean; badge?: number | null }) {
  return (
    <span className="relative">
      <Tooltip size="sm" delayDuration={500}>
        <Tooltip.Trigger asChild>
          <IconButton asChild icon={icon} aria-label={badge ? `${label}, ${badge}` : label} preset="ghost" variant="secondary" size="md" className={active ? "bg-ws-dynamic-secondary-hover" : undefined}>
            <Link href={href} aria-current={active ? "page" : undefined} />
          </IconButton>
        </Tooltip.Trigger>
        <Tooltip.Content side="right">
          <Tooltip.Label>{label}</Tooltip.Label>
        </Tooltip.Content>
      </Tooltip>
      {badge ? <CountBadge count={badge} compact corner /> : null}
    </span>
  );
}

function ProfileControl({
  wide,
  admin,
  clerk,
  profile,
  brandName,
}: {
  wide: boolean;
  admin: boolean;
  clerk: boolean;
  profile?: AccountProfile | null;
  brandName: string | null;
}) {
  if (profile) return <AccountMenu wide={wide} admin={admin} profile={profile} brandName={brandName} onSignOut={() => undefined} />;
  if (clerk) return <ClerkAccount wide={wide} admin={admin} brandName={brandName} />;
  return <SignInControl wide={wide} />;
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
  scroll = true,
  profile = undefined,
}: {
  active?: "home" | "library" | "inbox" | "account" | "saved" | "generated" | "radar";
  crumb: ReactNode;
  actions?: ReactNode;
  setup?: SetupStep[];
  brand?: ShellBrand | null;
  rail?: ReactNode;
  children: ReactNode;
  admin?: boolean;
  pending?: number | null;
  clerk?: boolean;
  scroll?: boolean;
  profile?: AccountProfile | null;
}) {
  const wide = Boolean(setup?.length);
  const current = useBrand(brand);
  useEffect(() => { syncSaved(); }, []);
  const generated = useGeneratedCount();
  const showGenerated = generated > 0 || active === "generated";
  const links: { href: string; label: string; id: "inbox"; show: boolean }[] = [
    { href: "/inbox", label: "Inbox", id: "inbox", show: admin },
  ];
  return (
    <div className="app-frame">
      <aside className="app-side" data-wide={wide ? "" : undefined}>
        <Logo wide={wide} />
        <nav className={wide ? "mt-4 flex flex-col gap-0.5" : "mt-ws-6 flex shrink-0 flex-col items-center gap-ws-4"}>
          {!wide ? rail : null}
          {!wide ? (
            <>
              <IconTip href="/home" label="Home" icon={HomeSlot} active={active === "home"} />
              <IconTip href="/" label="Library" icon={LibrarySlot} active={active === "library"} />
              <IconTip href="/saved" label="Saved" icon={SavedSlot} active={active === "saved"} />
              <IconTip href="/radar" label="Competition Radar" icon={RadarSlot} active={active === "radar"} />
              {showGenerated ? <IconTip href="/generated" label="Generated" icon={GeneratedSlot} active={active === "generated"} badge={generated || null} /> : null}
            </>
          ) : (
            <Link href="/saved" data-on={active === "saved"} aria-label="Saved" className="flex h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-[#262626] hover:bg-[#efefef] data-[on=true]:bg-[#efefef] data-[on=true]:font-medium data-[on=true]:text-[#0a0a0a]">
              <span className="text-[#525252]"><Hi icon={Bookmark01Icon} size={20} className="size-ws-11" /></span>
              Saved
            </Link>
          )}
        </nav>
        {setup?.length ? (
          <>
            <p className="mt-5 mb-1.5 px-2.5 text-xs font-medium text-[#8a8a8a]">Setup</p>
            <div className="flex flex-col">
              {setup.map((step) => (
                <div key={step.label} data-state={step.state} className="flex h-[30px] items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] text-[#a3a3a3] data-[state=done]:text-[#525252] data-[state=on]:bg-[#efefef] data-[state=on]:font-medium data-[state=on]:text-[#0a0a0a]">
                  <span className="grid size-4 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_#d4d4d4] data-[state=done]:bg-[#0a0a0a] data-[state=done]:shadow-none data-[state=on]:shadow-[inset_0_0_0_1.5px_#0a0a0a]" data-state={step.state}>
                    {step.state === "done" ? (
                      <Hi icon={Tick02Icon} size={10} className="size-2.5 text-white" />
                    ) : step.state === "on" ? <span className="size-1.5 rounded-full bg-[#0a0a0a]" /> : null}
                  </span>
                  {step.label}
                </div>
              ))}
            </div>
          </>
        ) : null}
        <div className={wide ? "mt-auto flex w-full flex-col gap-ws-4 pt-ws-4" : "mt-auto flex w-full shrink-0 flex-col items-center gap-ws-4 pt-ws-2 pb-ws-2"}>
          {links.filter((item) => item.show).map((item) => {
            const badge = pending;
            if (!wide) {
              return <IconTip key={item.href} href={item.href} label={item.label} icon={InboxSlot} active={active === item.id} badge={badge} />;
            }
            return (
              <Link key={item.href} href={item.href} data-on={active === item.id} aria-label={item.label} className="flex h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-[#262626] hover:bg-[#efefef] data-[on=true]:bg-[#efefef] data-[on=true]:font-medium data-[on=true]:text-[#0a0a0a]">
                <span className="text-[#525252]"><Hi icon={InboxIcon} size={20} className="size-ws-11" /></span>
                {item.label}
                {badge ? <span className="ml-auto text-xs text-[#737373]">{countLabel(badge, false)}</span> : null}
              </Link>
            );
          })}
          <ProfileControl wide={wide} admin={admin} clerk={clerk} profile={profile} brandName={current.name === "New brand" ? null : current.name} />
        </div>
      </aside>
      <div className="app-main">
        <div className="app-bar">
          <div className="flex items-center gap-ws-4">{crumb}</div>
          <div className="flex-1" />
          <div className="flex items-center gap-2">{actions}</div>
        </div>
        <div className={scroll ? "min-h-0 flex-1 overflow-auto" : "flex min-h-0 flex-1 overflow-hidden"}>{children}</div>
      </div>
    </div>
  );
}

export function LibraryCrumb() {
  return <Crumb items={["Library"]} />;
}

export function Crumb({ items }: { items: string[] }) {
  return (
    <Breadcrumbs>
      {items.map((item, index) => (
        <Breadcrumbs.Item
          key={`${item}-${index}`}
          aria-disabled={index === items.length - 1}
          tabIndex={index === items.length - 1 ? -1 : 0}
          className={index === items.length - 1 ? "typography-label-strong-md text-ws-static-strong" : undefined}
        >
          {item}
        </Breadcrumbs.Item>
      ))}
    </Breadcrumbs>
  );
}
