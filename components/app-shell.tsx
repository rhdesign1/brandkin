"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { IconSvgElement } from "@hugeicons/react";
import { AiMagicIcon, Bookmark01Icon, Home01Icon, InboxIcon, LibraryIcon, Notification01Icon, Radar01Icon, Search01Icon, SidebarLeftIcon } from "@hugeicons/core-free-icons";
import { Breadcrumbs, DropdownMenu, IconButton, Tooltip } from "@wideset/react";
import { BookmarkSolid, HomeSolid, SolidIcon, InboxSolid, LibrarySolid, MagicSolid, RadarSolid } from "@/components/side-icons";
import { Hi, hi } from "@/components/hugeicon";
import { AccountMenu, ClerkAccount, SignInControl, type AccountProfile } from "@/components/account-menu";
import { ProductMark } from "@/components/product-mark";
import type { BrandKit } from "@/lib/generate/types";
import { syncSaved } from "@/lib/shortlist";
import { useCanvasSlots } from "@/lib/generate/canvas-store";
import { markAllRead, useNotices } from "@/lib/notifications";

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

function Logo() {
  return (
    <Link href="/home" className="side-logo" aria-label="Adkin, home">
      <ProductMark />
      <span className="side-label text-[16px] leading-[24px] font-semibold tracking-[-0.24px]">Adkin</span>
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

const ToggleSlot = hi(SidebarLeftIcon);
const BellSlot = hi(Notification01Icon);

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

/** Sidebar state lives on <html data-sidebar>, set before paint by the script in the root layout. */
const SIDEBAR_KEY = "adkin.sidebar";

function sidebarOpen(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.sidebar === "open";
}

const sidebarListeners = new Set<() => void>();

function setSidebar(open: boolean) {
  if (open) document.documentElement.dataset.sidebar = "open";
  else delete document.documentElement.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_KEY, open ? "open" : "closed");
  } catch {
    // Blocked storage only forgets the choice.
  }
  sidebarListeners.forEach((listener) => listener());
}

function useSidebarOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      sidebarListeners.add(listener);
      return () => { sidebarListeners.delete(listener); };
    },
    sidebarOpen,
    () => false,
  );
}

function SideLink({ href, label, icon, activeIcon, active, open, badge }: { href: string; label: string; icon: IconSvgElement; activeIcon: IconSvgElement; active: boolean; open: boolean; badge?: number | null }) {
  const link = (
    <Link href={href} aria-label={badge ? `${label}, ${badge}` : label} aria-current={active ? "page" : undefined} data-on={active || undefined} className="side-link">
      <span className="side-icon">
        {active ? <SolidIcon icon={activeIcon} /> : <Hi icon={icon} size={20} />}
        {badge && !open ? <span className="side-dot" aria-hidden /> : null}
      </span>
      <span className="side-label">{label}</span>
      {badge && open ? <span className="ml-auto text-ws-static-subtle typography-caption-md">{countLabel(badge, false)}</span> : null}
    </Link>
  );
  if (open) return link;
  return (
    <Tooltip size="sm" arrow={false} delayDuration={300}>
      <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
      <Tooltip.Content side="right" sideOffset={8} className="side-tip">
        <Tooltip.Label>{label}</Tooltip.Label>
      </Tooltip.Content>
    </Tooltip>
  );
}

/** Search in the sidebar: focuses the library search where there is one, otherwise opens the library with it focused. */
function SideSearch({ open }: { open: boolean }) {
  const router = useRouter();
  const button = (
    <button
      type="button"
      className="side-search"
      aria-label="Search the library"
      onClick={() => {
        const input = document.querySelector<HTMLInputElement>("input[name=q]");
        if (input) input.focus();
        else router.push("/#search");
      }}
    >
      <Hi icon={Search01Icon} size={20} className="shrink-0 text-ws-static-faint" />
      <span className="side-label">Search</span>
    </button>
  );
  if (open) return button;
  return (
    <Tooltip size="sm" arrow={false} delayDuration={300}>
      <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
      <Tooltip.Content side="right" sideOffset={8} className="side-tip">
        <Tooltip.Label>Search</Tooltip.Label>
      </Tooltip.Content>
    </Tooltip>
  );
}

function SidebarToggle({ open }: { open: boolean }) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "b" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      setSidebar(!sidebarOpen());
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const label = open ? "Collapse sidebar" : "Expand sidebar";
  return (
    <Tooltip size="sm" delayDuration={500}>
      <Tooltip.Trigger asChild>
        <IconButton type="button" icon={ToggleSlot} aria-label={label} aria-expanded={open} preset="ghost" variant="secondary" size="md" className="text-ws-static-subtle" onClick={() => setSidebar(!open)} />
      </Tooltip.Trigger>
      <Tooltip.Content side="bottom">
        <Tooltip.Label>{label} · ⌘B</Tooltip.Label>
      </Tooltip.Content>
    </Tooltip>
  );
}

function timeAgo(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString();
}

/** The bell: finished generations and other things that happened while you were elsewhere. */
function Notifications() {
  const router = useRouter();
  const notices = useNotices();
  const unread = notices.filter((item) => !item.read).length;
  return (
    <DropdownMenu onOpenChange={(next) => { if (!next) markAllRead(); }}>
      <DropdownMenu.Trigger asChild>
        <span className="relative inline-flex">
          <IconButton type="button" icon={BellSlot} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} preset="ghost" variant="secondary" size="md" className="text-ws-static-subtle" />
          {unread ? <span className="bell-dot" aria-hidden /> : null}
        </span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end" className="w-[320px]">
        <DropdownMenu.Label>Notifications</DropdownMenu.Label>
        {notices.length ? notices.slice(0, 8).map((item) => (
          <DropdownMenu.Item key={item.id} onSelect={() => { if (item.href) router.push(item.href); }} className="items-start">
            <span className="flex min-w-0 flex-col gap-ws-1">
              <span className={`typography-label-md ${item.read ? "text-ws-static-base" : "text-ws-static-strong"}`}>{item.text}</span>
              <span className="typography-caption-md text-ws-static-subtle">{item.detail ? `${item.detail} · ` : ""}{timeAgo(item.at)}</span>
            </span>
          </DropdownMenu.Item>
        )) : (
          <p className="px-ws-7 pt-ws-3 pb-ws-7 typography-body-sm text-ws-static-subtle">Nothing new. When a generation is done, it shows up here.</p>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

export function AppShell({
  active,
  crumb,
  actions,
  brand,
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
  /** Kept for callers from the old setup sidebar; the shell no longer shows steps. */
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
  const open = useSidebarOpen();
  const current = useBrand(brand);
  useEffect(() => { syncSaved(); }, []);
  const generated = useGeneratedCount();
  const showGenerated = generated > 0 || active === "generated";
  return (
    <div className="app-frame">
      <aside className="app-side" aria-label="Main">
        <Logo />
        <nav className="side-nav">
          <SideSearch open={open} />
          <SideLink href="/home" label="Home" icon={Home01Icon} activeIcon={HomeSolid} active={active === "home"} open={open} />
          <SideLink href="/" label="Library" icon={LibraryIcon} activeIcon={LibrarySolid} active={active === "library"} open={open} />
          <SideLink href="/saved" label="Bookmarks" icon={Bookmark01Icon} activeIcon={BookmarkSolid} active={active === "saved"} open={open} />
          <SideLink href="/radar" label="Radar" icon={Radar01Icon} activeIcon={RadarSolid} active={active === "radar"} open={open} />
          {showGenerated ? <SideLink href="/generated" label="Generated" icon={AiMagicIcon} activeIcon={MagicSolid} active={active === "generated"} open={open} badge={generated || null} /> : null}
          {admin ? <SideLink href="/inbox" label="Inbox" icon={InboxIcon} activeIcon={InboxSolid} active={active === "inbox"} open={open} badge={pending} /> : null}
        </nav>
        <div className="side-foot">
          <ProfileControl wide={open} admin={admin} clerk={clerk} profile={profile} brandName={current.name === "New brand" ? null : current.name} />
        </div>
      </aside>
      <div className="app-main">
        <div className="app-bar">
          <SidebarToggle open={open} />
          <div className="-ml-[2px] flex min-w-0 items-center gap-ws-4">{crumb}</div>
          <div className="flex-1" />
          <div className="flex items-center gap-ws-5">{actions}</div>
          <Notifications />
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
