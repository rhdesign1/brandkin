"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { IconSvgElement } from "@hugeicons/react";
import { AiMagicIcon, ArrowRight01Icon, Bookmark01Icon, FingerPrintIcon, Home01Icon, LibraryIcon, Notification01Icon, Radar01Icon, Search01Icon, SidebarLeftIcon } from "@hugeicons/core-free-icons";
import { Breadcrumbs, DropdownMenu, IconButton, Tooltip } from "@wideset/react";
import { BookmarkSolid, HomeSolid, SolidIcon, LibrarySolid, MagicSolid, RadarSolid } from "@/components/side-icons";
import { Hi, hi } from "@/components/hugeicon";
import { AccountMenu, ClerkAccount, SignInControl, type AccountProfile } from "@/components/account-menu";
import { BrandNudge, useBrandStrength } from "@/components/brand/brand-nudge";
import { changeStoredKit, useBrandLook, useStoredKit } from "@/components/use-brand-kit";
import { ProductMark } from "@/components/product-mark";
import type { BrandKit } from "@/lib/generate/types";
import { syncSaved } from "@/lib/shortlist";
import { currentSession, openSession, restoreSets, useCanvasSlots, useCurrentSession, useRecents } from "@/lib/generate/canvas-store";
import { SetStack } from "@/components/set-thumb";
import { setForNotice } from "@/lib/generate/history";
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
  pending,
}: {
  wide: boolean;
  admin: boolean;
  clerk: boolean;
  profile?: AccountProfile | null;
  brandName: string | null;
  pending: number | null;
}) {
  if (profile) return <AccountMenu wide={wide} admin={admin} profile={profile} brandName={brandName} pending={pending} onSignOut={() => undefined} />;
  if (clerk) return <ClerkAccount wide={wide} admin={admin} brandName={brandName} pending={pending} />;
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
        {active && activeIcon !== icon ? <SolidIcon icon={activeIcon} /> : <Hi icon={icon} size={20} />}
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

/** Brand above the account: a card with the next step while something is missing, a plain link once it is full. */
function SideBrand({ active, open, kit }: { active: boolean; open: boolean; kit?: BrandKit | null }) {
  const strength = useBrandStrength(kit);
  if (strength === undefined && open) return null;
  if (strength?.missing.length && open) return <BrandNudge strength={strength} active={active} />;
  const label = strength?.missing.length ? `Brand, ${strength.score}% filled in` : "Brand";
  return <SideLink href="/brand" label={label} icon={FingerPrintIcon} activeIcon={FingerPrintIcon} active={active} open={open} />;
}

const RECENTS_SHOWN = 5;
/** Kept outside the component: every page mounts its own sidebar, and an opened list should stay open. */
let allRecents = false;

/** The sets of ads made lately, newest first, so a set can be opened again after leaving it. */
function SideRecents() {
  const recents = useRecents();
  const [all, setAll] = useState(allRecents);
  const current = useCurrentSession();
  const pathname = usePathname();
  if (!recents.length) return null;
  const isOn = (id: string) => pathname === "/generated" && id === current;
  const shown = all ? recents : recents.filter((item, index) => index < RECENTS_SHOWN || isOn(item.id));
  return (
    <nav className="side-recents" aria-label="Recents">
      <div className="side-recents-title">Recents</div>
      {shown.map((item) => {
        const on = isOn(item.id);
        return (
          <Link
            key={item.id}
            href={`/generated?s=${item.id}`}
            title={item.title}
            aria-current={on ? "page" : undefined}
            data-on={on || undefined}
            className="side-recent"
            onClick={() => { if (item.id !== current) openSession(item.id); }}
          >
            {item.title}
          </Link>
        );
      })}
      {recents.length > RECENTS_SHOWN ? (
        <button type="button" className="side-recent side-recents-more" aria-expanded={all} onClick={() => { allRecents = !all; setAll(!all); }}>
          {all ? "See less" : "See more"}
        </button>
      ) : null}
    </nav>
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
        <IconButton type="button" icon={ToggleSlot} aria-label={label} aria-expanded={open} preset="ghost" variant="secondary" size="md" className="app-bar-icon text-ws-static-subtle" onClick={() => setSidebar(!open)} />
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

/** The bell: finished sets of ads, each with its ads drawn small, newest first. */
function Notifications() {
  const router = useRouter();
  const notices = useNotices();
  const recents = useRecents();
  const unread = notices.filter((item) => !item.read).length;
  return (
    <DropdownMenu onOpenChange={(next) => { if (!next) markAllRead(); }}>
      <DropdownMenu.Trigger asChild>
        <span className="relative inline-flex">
          <IconButton type="button" icon={BellSlot} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} preset="ghost" variant="secondary" size="md" className="app-bar-icon text-ws-static-subtle" />
          {unread ? <span className="bell-dot" aria-hidden /> : null}
        </span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end" className="notice-menu w-[380px]">
        <div className="flex items-center justify-between px-ws-7 pt-ws-5 pb-ws-3">
          <span className="typography-label-md text-ws-static-strong">Notifications</span>
          {unread ? <span className="typography-caption-md text-ws-static-subtle">{unread} new</span> : null}
        </div>
        {notices.length ? (
          <div className="notice-list">
            {notices.slice(0, 8).map((item) => {
              const set = setForNotice(item, recents);
              const ads = set?.slots.filter((slot) => slot.variant) ?? [];
              return (
                <DropdownMenu.Item
                  key={item.id}
                  className="notice-item"
                  onSelect={() => {
                    if (set && set.id !== currentSession()) openSession(set.id);
                    if (set) router.push(`/generated?s=${set.id}`);
                    else if (item.href) router.push(item.href);
                  }}
                >
                  {ads.length ? <span className="notice-lead"><SetStack slots={ads} size={40} /></span> : null}
                  <span className="flex min-w-0 flex-1 flex-col gap-ws-1">
                    <span className="flex items-center gap-ws-4">
                      <span className="typography-label-md text-ws-static-strong">{item.text}</span>
                      {item.read ? null : <span className="notice-dot" aria-label="New" />}
                    </span>
                    {item.detail ? <span className="typography-body-sm line-clamp-2 text-ws-static-base">{item.detail}</span> : null}
                    <span className="typography-caption-md text-ws-static-subtle">{timeAgo(item.at)}</span>
                  </span>
                </DropdownMenu.Item>
              );
            })}
          </div>
        ) : (
          <p className="px-ws-7 pt-ws-3 pb-ws-7 typography-body-sm text-ws-static-subtle">Nothing new. When a set of ads is done, it shows up here.</p>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

/**
 * Loading screens and a few pages render the shell before they know the plan, so the shell keeps
 * the last admin state and inbox count it was told for this tab. Without it the Inbox link would
 * vanish and come back on every move between sections.
 */
const SHELL_KEY = "adkin.shell";
let shellMemory: { admin: boolean; pending: number | null } | null = null;

function rememberedShell(): { admin: boolean; pending: number | null } {
  if (shellMemory) return shellMemory;
  try {
    const saved = JSON.parse(sessionStorage.getItem(SHELL_KEY) || "null") as { admin?: unknown; pending?: unknown } | null;
    shellMemory = { admin: saved?.admin === true, pending: typeof saved?.pending === "number" ? saved.pending : null };
  } catch {
    shellMemory = { admin: false, pending: null };
  }
  return shellMemory;
}

const shellListeners = new Set<() => void>();
const SERVER_SHELL = { admin: false, pending: null };

function useShellState(admin: boolean | undefined, pending: number | null | undefined) {
  // Read before paint on a move between pages, so the link never drops out for a frame.
  const memory = useSyncExternalStore(
    (listener) => {
      shellListeners.add(listener);
      return () => { shellListeners.delete(listener); };
    },
    rememberedShell,
    () => SERVER_SHELL,
  );
  useEffect(() => {
    if (admin === undefined && pending === undefined) return;
    const before = rememberedShell();
    const next = {
      admin: admin ?? before.admin,
      pending: admin === false ? null : pending ?? before.pending,
    };
    if (next.admin === before.admin && next.pending === before.pending) return;
    shellMemory = next;
    try {
      sessionStorage.setItem(SHELL_KEY, JSON.stringify(next));
    } catch {
      // Blocked storage only brings the flicker back.
    }
    shellListeners.forEach((listener) => listener());
  }, [admin, pending]);
  return {
    admin: admin ?? memory.admin,
    pending: pending ?? (admin === false ? null : memory.pending),
  };
}

export function AppShell({
  active,
  crumb,
  actions,
  brand,
  children,
  admin: adminProp,
  pending: pendingProp,
  clerk = false,
  scroll = true,
  profile = undefined,
  kit = undefined,
}: {
  active?: "home" | "library" | "inbox" | "account" | "saved" | "generated" | "radar" | "brand";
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
  /** The brand while it is being edited; other pages read the saved one. */
  kit?: BrandKit | null;
}) {
  const { admin, pending } = useShellState(adminProp, pendingProp);
  const open = useSidebarOpen();
  const current = useBrand(brand);
  useEffect(() => { syncSaved(); void restoreSets(); }, []);
  const savedKit = useStoredKit();
  // The brand page holds its own copy while it is edited and looks for itself.
  useBrandLook(kit === undefined ? savedKit : null, changeStoredKit);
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
        </nav>
        <SideRecents />
        <div className="side-foot">
          <SideBrand active={active === "brand"} open={open} kit={kit} />
          <ProfileControl wide={open} admin={admin} clerk={clerk} profile={profile} brandName={current.name === "New brand" ? null : current.name} pending={pending} />
        </div>
      </aside>
      <div className="app-main">
        <div className="app-bar">
          <SidebarToggle open={open} />
          <div className={`flex min-w-0 items-center ${actions ? "max-sm:max-w-[45%] max-sm:shrink-0" : ""}`}>{crumb}</div>
          <div className="flex-1" />
          <div className="scroll-hide flex items-center gap-ws-5 whitespace-nowrap max-sm:min-w-0 max-sm:overflow-x-auto max-sm:[&>*]:shrink-0">{actions}</div>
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

/** The generated page: which set is open, by the name it has in Recents. */
export function GeneratedCrumb() {
  const recents = useRecents();
  const current = useCurrentSession();
  const title = recents.find((item) => item.id === current)?.title;
  return <Crumb items={title ? ["Generated", title] : ["Generated"]} />;
}

/** A step in the top bar. With an href or an onClick it leads back there; without one it only says where you are. */
export type CrumbItem = string | { label: string; href?: string; onClick?: () => void };

/** The path to this page: parents in grey, then a chevron, then the page itself in strong text. */
export function Crumb({ items }: { items: CrumbItem[] }) {
  return (
    <Breadcrumbs className="app-crumbs min-w-0">
      {items.flatMap((entry, index) => {
        const item = typeof entry === "string" ? { label: entry } : entry;
        const last = index === items.length - 1;
        const label = <span className="truncate">{item.label}</span>;
        const key = `${index}-${item.label}`;
        const step = last || (!item.href && !item.onClick) ? (
          <Breadcrumbs.Item key={key} asChild aria-disabled className={last ? "typography-caption-strong-md text-ws-static-strong" : "text-ws-static-subtle"}>
            <span title={item.label}>{label}</span>
          </Breadcrumbs.Item>
        ) : item.href ? (
          <Breadcrumbs.Item key={key} asChild><Link href={item.href}>{label}</Link></Breadcrumbs.Item>
        ) : (
          <Breadcrumbs.Item key={key} onClick={item.onClick}>{label}</Breadcrumbs.Item>
        );
        return last ? [step] : [step, <Breadcrumbs.Divider key={`${key}-divider`}><Hi icon={ArrowRight01Icon} size={12} /></Breadcrumbs.Divider>];
      })}
    </Breadcrumbs>
  );
}
