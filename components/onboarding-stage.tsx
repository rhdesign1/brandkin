"use client";

import { useMemo, type ReactNode } from "react";
import {
  Briefcase01Icon,
  Building03Icon,
  Calendar03Icon,
  Facebook02Icon,
  File02Icon,
  Image02Icon,
  Linkedin01Icon,
  Megaphone01Icon,
  Money03Icon,
  PlayIcon,
  Presentation01Icon,
  Rocket01Icon,
  UserAdd01Icon,
  UserGroupIcon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { Hi } from "@/components/hugeicon";
import { AD_GOALS, type AdGoal, type BrandAsset, type BusinessProfile, type Competitor } from "@/lib/generate/types";

/*
 * The right half of the onboarding: a soft gradient panel with a small drawing of the step.
 * Every drawing reads the answers live, so a pick on the left shows up here at once.
 * Drawings are decorative: the left column carries every label a screen reader needs.
 */

/** Left column for the step, right panel for its drawing. The panel is dropped below lg. */
export function OnboardingSplit({ panel, interactive = false, children }: { panel: ReactNode; interactive?: boolean; children: ReactNode }) {
  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-2">
      <main className="flex min-w-0 justify-center px-ws-12 py-ws-14 lg:items-center lg:py-ws-14">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
      <aside aria-hidden={interactive ? undefined : true} aria-label={interactive ? "Your brand kit" : undefined} className="onboarding-panel relative overflow-hidden max-lg:hidden">
        <div className="absolute inset-0 grid place-items-center overflow-y-auto p-ws-14">{panel}</div>
      </aside>
    </div>
  );
}

/* ---------- shared pieces ---------- */

const R = 10;

/** An elbow from (x1, y1) right to x, then vertical, then right to (x2, y2), with rounded corners. */
function elbow(x1: number, y1: number, x: number, x2: number, y2: number): string {
  if (Math.abs(y2 - y1) < 1) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const down = y2 > y1 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `L ${x - R} ${y1}`,
    `Q ${x} ${y1} ${x} ${y1 + down * R}`,
    `L ${x} ${y2 - down * R}`,
    `Q ${x} ${y2} ${x + R} ${y2}`,
    `L ${x2} ${y2}`,
  ].join(" ");
}

/** A vertical drop from (x1, y1) to a bus at busY, across, and down into (x2, y2). */
function drop(x1: number, y1: number, busY: number, x2: number, y2: number): string {
  if (Math.abs(x2 - x1) < 1) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const side = x2 > x1 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `L ${x1} ${busY - R}`,
    `Q ${x1} ${busY} ${x1 + side * R} ${busY}`,
    `L ${x2 - side * R} ${busY}`,
    `Q ${x2} ${busY} ${x2} ${busY + R}`,
    `L ${x2} ${y2}`,
  ].join(" ");
}

function Wire({ d, on }: { d: string; on: boolean }) {
  return <path d={d} fill="none" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" className={`onboarding-wire ${on ? "is-on" : ""}`} />;
}

/** The person's brand before we know what it looks like: a dashed tile, so a wide logo never has to fit a circle. */
/** Where the person is in the whole setup: a short bar for this step, dots for the rest. */
export function FlowDots({ count, at }: { count: number; at: number }) {
  return (
    <div aria-hidden="true" className="mb-ws-9 flex items-center gap-[4px]">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={`h-[3px] rounded-full transition-all duration-300 ${index === at ? "w-ws-9 bg-ws-dynamic-primary-default" : index < at ? "w-[3px] bg-ws-dynamic-primary-default" : "w-[3px] bg-ws-dynamic-primary-default opacity-20"}`} />
      ))}
    </div>
  );
}

export function BrandPlaceholder({ className = "" }: { className?: string }) {
  return (
    <div className={`flex w-20 flex-col items-center gap-ws-7 ${className}`}>
      <span className="onboarding-brand-tile grid size-20 place-items-center rounded-[20px]">
        <Hi icon={Building03Icon} size={22} className="onboarding-ink-muted" />
      </span>
      <span className="onboarding-ink-muted text-[13px] leading-[18px] font-medium whitespace-nowrap">Your brand</span>
    </div>
  );
}

function Pill({ icon, label, on, className = "", style }: { icon?: IconSvgElement; label: string; on: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={`onboarding-pill ${on ? "is-on" : ""} ${className}`} style={style}>
      {icon ? <Hi icon={icon} size={16} /> : null}
      {label}
    </span>
  );
}

/* ---------- 1. goals ---------- */

const GOAL_ICON: Record<AdGoal, IconSvgElement> = {
  leads: UserAdd01Icon,
  demos: Calendar03Icon,
  signups: Rocket01Icon,
  sales: Money03Icon,
  awareness: Megaphone01Icon,
  events: Presentation01Icon,
  hiring: Briefcase01Icon,
};

/** Your brand fanning out to every goal. Picked goals are solid, the rest wait faded. */
export function GoalsDrawing({ goals }: { goals: AdGoal[] }) {
  const gap = 56;
  const height = AD_GOALS.length * gap;
  const mid = height / 2;
  const pillX = 250;
  return (
    <div className="relative" style={{ width: 420, height }}>
      <svg className="absolute inset-0 overflow-visible" width={420} height={height}>
        {/* Faded wires first, so a picked wire is never drawn over by a dashed one. */}
        {[false, true].map((layer) => AD_GOALS.map((goal, index) => (goals.includes(goal.id) === layer
          ? <Wire key={goal.id} d={elbow(80, mid, 180, pillX, index * gap + gap / 2)} on={layer} />
          : null)))}
      </svg>
      <div className="absolute left-0" style={{ top: mid - 40 }}><BrandPlaceholder /></div>
      {AD_GOALS.map((goal, index) => (
        <Pill key={goal.id} icon={GOAL_ICON[goal.id]} label={goal.label} on={goals.includes(goal.id)} className="absolute" style={{ left: pillX, top: index * gap + gap / 2 - 21 }} />
      ))}
    </div>
  );
}

/* ---------- 2. platforms ---------- */

type Format = { label: string; w: number; h: number };
const FORMATS: Record<"LinkedIn" | "Meta", Format[]> = {
  LinkedIn: [{ label: "1:1", w: 56, h: 56 }, { label: "1.91:1", w: 96, h: 50 }],
  Meta: [{ label: "1:1", w: 56, h: 56 }, { label: "4:5", w: 52, h: 65 }, { label: "9:16", w: 42, h: 75 }],
};

/** Your brand to LinkedIn and Meta, each with the ad sizes it asks for. */
export function PlatformsDrawing({ platforms }: { platforms: string[] }) {
  const rows: { id: "LinkedIn" | "Meta"; icon: IconSvgElement; y: number }[] = [
    { id: "LinkedIn", icon: Linkedin01Icon, y: 60 },
    { id: "Meta", icon: Facebook02Icon, y: 260 },
  ];
  const mid = 160;
  const pillX = 180;
  return (
    <div className="relative" style={{ width: 520, height: 320 }}>
      <svg className="absolute inset-0 overflow-visible" width={520} height={320}>
        {rows.map((row) => {
          const on = platforms.includes(row.id);
          return <g key={row.id}><Wire d={elbow(80, mid, 130, pillX, row.y)} on={on} /><Wire d={`M ${pillX + 112} ${row.y} L ${pillX + 168} ${row.y}`} on={false} /></g>;
        })}
      </svg>
      <div className="absolute left-0" style={{ top: mid - 40 }}><BrandPlaceholder /></div>
      {rows.map((row) => {
        const on = platforms.includes(row.id);
        return (
          <div key={row.id}>
            <Pill icon={row.icon} label={row.id} on={on} className="absolute" style={{ left: pillX, top: row.y - 21 }} />
            <div className={`onboarding-fade absolute flex items-center gap-ws-7 ${on ? "is-on" : ""}`} style={{ left: pillX + 176, top: row.y - 38 }}>
              {FORMATS[row.id].map((format) => (
                <div key={format.label} className="flex flex-col items-center gap-ws-3">
                  <div className="grid place-items-center" style={{ height: 76 }}>
                    <span className="onboarding-format block rounded-[8px]" style={{ width: format.w, height: format.h }} />
                  </div>
                  <span className="onboarding-ink-muted text-[11px] leading-[14px]">{format.label}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- 3. sells to ---------- */

function CompanyCard({ faded }: { faded?: boolean }) {
  return (
    <span className={`onboarding-card flex h-[52px] w-[190px] items-center gap-ws-7 px-ws-7 ${faded ? "opacity-60" : ""}`}>
      <span className="onboarding-skel size-7 shrink-0 rounded-[8px]" />
      <span className="flex min-w-0 flex-1 flex-col gap-[6px]">
        <span className="onboarding-skel h-[6px] w-[72px] rounded-full" />
        <span className="onboarding-skel h-[6px] w-[48px] rounded-full" />
      </span>
      <span className="flex -space-x-[6px]">{[0, 1, 2].map((index) => <span key={index} className="onboarding-avatar size-[18px] rounded-full" />)}</span>
    </span>
  );
}

function PersonCard({ faded }: { faded?: boolean }) {
  return (
    <span className={`onboarding-card flex h-[52px] w-[150px] items-center gap-ws-7 px-ws-7 ${faded ? "opacity-60" : ""}`}>
      <span className="onboarding-avatar size-7 shrink-0 rounded-full" />
      <span className="flex min-w-0 flex-1 flex-col gap-[6px]">
        <span className="onboarding-skel h-[6px] w-[64px] rounded-full" />
        <span className="onboarding-skel h-[6px] w-[40px] rounded-full" />
      </span>
    </span>
  );
}

/** Your brand to companies, people or both, with who you would be talking to. */
export function SellsToDrawing({ sellsTo }: { sellsTo: BusinessProfile["sellsTo"] }) {
  const companies = sellsTo === "b2b" || sellsTo === "both";
  const people = sellsTo === "b2c" || sellsTo === "both";
  const rows = [
    { id: "companies", label: "Companies", icon: Building03Icon, y: 80, on: companies },
    { id: "people", label: "People", icon: UserGroupIcon, y: 280, on: people },
  ];
  const mid = 180;
  const pillX = 180;
  const cardX = 360;
  return (
    <div className="relative" style={{ width: 560, height: 360 }}>
      <svg className="absolute inset-0 overflow-visible" width={560} height={360}>
        {rows.map((row) => <Wire key={row.id} d={elbow(80, mid, 130, pillX, row.y)} on={row.on} />)}
        {rows.map((row) => [-64, 0, 64].map((offset) => (
          <g key={`${row.id}${offset}`} className={`onboarding-fade ${row.on ? "is-on" : ""}`}>
            <Wire d={elbow(pillX + 120, row.y, cardX - 30, cardX, row.y + offset)} on={false} />
          </g>
        )))}
      </svg>
      <div className="absolute left-0" style={{ top: mid - 40 }}><BrandPlaceholder /></div>
      {rows.map((row) => (
        <div key={row.id}>
          <Pill icon={row.icon} label={row.label} on={row.on} className="absolute" style={{ left: pillX, top: row.y - 21 }} />
          <div className={`onboarding-fade absolute flex flex-col gap-ws-7 ${row.on ? "is-on" : ""}`} style={{ left: cardX, top: row.y - 26 - 64 }}>
            {[0, 1, 2].map((index) => (row.id === "companies" ? <CompanyCard key={index} faded={index !== 1} /> : <PersonCard key={index} faded={index !== 1} />))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- 4. folders ---------- */

type FolderId = "images" | "videos" | "pdfs";

export function folderOf(asset: BrandAsset): FolderId {
  if (asset.kind === "manual" || asset.mime === "application/pdf") return "pdfs";
  if (asset.mime.startsWith("video/")) return "videos";
  return "images";
}

const FOLDERS: { id: FolderId; label: string; icon: IconSvgElement }[] = [
  { id: "images", label: "Images", icon: Image02Icon },
  { id: "videos", label: "Videos", icon: Video01Icon },
  { id: "pdfs", label: "PDFs", icon: File02Icon },
];

function Peek({ folder, asset, index, src }: { folder: FolderId; asset: BrandAsset; index: number; src: (asset: BrandAsset) => string }) {
  const tilt = [-6, 2, 8][index] ?? 0;
  const left = 20 + index * 38;
  const base = "onboarding-peek absolute top-[-14px] size-14 overflow-hidden rounded-[8px]";
  const style = { left, transform: `rotate(${tilt}deg)`, animationDelay: `${index * 70}ms` };
  if (folder === "images") return <span className={`${base} onboarding-card`} style={style}><img src={src(asset)} alt="" className="size-full object-cover" /></span>;
  if (folder === "videos") return <span className={`${base} grid place-items-center bg-[#16181d] text-white`} style={style}><Hi icon={PlayIcon} size={14} /></span>;
  return (
    <span className={`${base} onboarding-card flex flex-col gap-[5px] p-[9px]`} style={style}>
      {[30, 24, 28, 18].map((width, line) => <span key={line} className="onboarding-skel h-[3px] rounded-full" style={{ width }} />)}
    </span>
  );
}

/** Your brand over three folders. What you drop lands in the right one and peeks out of it. */
export function FoldersDrawing({ assets, src }: { assets: BrandAsset[]; src: (asset: BrandAsset) => string }) {
  const grouped = useMemo(() => {
    const out: Record<FolderId, BrandAsset[]> = { images: [], videos: [], pdfs: [] };
    for (const asset of assets) out[folderOf(asset)].push(asset);
    return out;
  }, [assets]);
  const width = 560;
  const centers = [84, 280, 476];
  return (
    <div className="relative" style={{ width, height: 330 }}>
      <svg className="absolute inset-0 overflow-visible" width={width} height={330}>
        {centers.map((x, index) => <Wire key={index} d={drop(280, 120, 155, x, 230)} on={grouped[FOLDERS[index].id].length > 0} />)}
      </svg>
      <div className="absolute" style={{ left: 240, top: 0 }}><BrandPlaceholder /></div>
      {FOLDERS.map((folder, index) => (
        <div key={folder.id} className="absolute" style={{ left: centers[index] - 84, top: 206, width: 168, height: 124 }}>
          <span className="onboarding-folder-back absolute inset-x-0 top-0 h-[104px] rounded-[12px]" />
          <span className="onboarding-folder-tab absolute top-[-8px] left-0 h-[20px] w-[64px] rounded-t-[10px]" />
          {grouped[folder.id].slice(0, 3).map((asset, at) => <Peek key={asset.key} folder={folder.id} asset={asset} index={at} src={src} />)}
          <span className="onboarding-card absolute inset-x-0 bottom-0 flex h-[84px] items-end gap-ws-5 p-ws-9">
            <Hi icon={folder.icon} size={16} className="onboarding-ink-muted" />
            <span className="text-[14px] leading-[20px] font-medium">{folder.label}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/* ---------- 5. competitors ---------- */

const SLOTS = [
  { ring: 1, angle: -30 },
  { ring: 2, angle: 140 },
  { ring: 2, angle: -120 },
  { ring: 3, angle: 60 },
  { ring: 3, angle: -170 },
  { ring: 1, angle: 165 },
  { ring: 3, angle: -60 },
  { ring: 2, angle: 20 },
];
const RINGS = [0, 110, 175, 240];
const SWATCHES = ["#ff6a1a", "#16181d", "#6d28d9", "#0ea5e9", "#16a34a", "#e11d48", "#f59e0b", "#4f46e5"];

/** Your brand in the middle, the competitors you keep on its orbits. Unticked ones fade out of the way. */
export function OrbitDrawing({ competitors }: { competitors: Competitor[] }) {
  const size = 560;
  const c = size / 2;
  const shown = competitors.slice(0, SLOTS.length);
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="absolute inset-0 overflow-visible" width={size} height={size}>
        {RINGS.slice(1).map((r) => <circle key={r} cx={c} cy={c} r={r} fill="none" strokeWidth={1} className="onboarding-ring" />)}
      </svg>
      <div className="onboarding-orbit absolute inset-0">
        {[{ ring: 2, angle: -80 }, { ring: 3, angle: 110 }, { ring: 1, angle: 95 }].map((dot, index) => {
          const r = RINGS[dot.ring];
          const a = (dot.angle * Math.PI) / 180;
          return <span key={index} className="onboarding-card absolute size-6 rounded-full" style={{ left: c + r * Math.cos(a) - 12, top: c + r * Math.sin(a) - 12 }}><span className="onboarding-skel absolute inset-[8px] rounded-full" /></span>;
        })}
      </div>
      <div className="absolute" style={{ left: c - 40, top: c - 40 }}><BrandPlaceholder /></div>
      {shown.map((item, index) => {
        const slot = SLOTS[index];
        const r = RINGS[slot.ring];
        const a = (slot.angle * Math.PI) / 180;
        const on = item.state !== "rejected";
        return (
          <span
            key={item.name}
            className={`onboarding-pill onboarding-orbit-pill absolute -translate-x-1/2 -translate-y-1/2 ${on ? "is-on" : ""}`}
            style={{ left: c + r * Math.cos(a), top: c + r * Math.sin(a), animationDelay: `${index * 60}ms` }}
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white" style={{ background: on ? SWATCHES[index % SWATCHES.length] : "#c9ced8" }}>{item.name.slice(0, 1).toUpperCase()}</span>
            <span className="flex flex-col leading-tight">
              <span className="text-[13px] font-medium">{item.name}</span>
              <span className="onboarding-ink-muted text-[11px]">{on ? (item.libraryAds ? `${item.libraryAds} ads` : "Watching") : "Not added"}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}

/* ---------- 6. source ---------- */

/** Before anything is read: the kit as empty slots, labelled with what will fill them. */
export function KitSkeleton({ host }: { host?: string }) {
  return (
    <div className="onboarding-card w-full max-w-[560px] rounded-[16px] p-ws-12">
      <div className="flex items-center gap-ws-7">
        <span className="grid size-10 place-items-center rounded-[10px] bg-[#0a0a0a] text-[15px] font-semibold text-white">{(host || "A").slice(0, 1).toUpperCase()}</span>
        <div>
          <p className="onboarding-ink-muted text-[12px] leading-[16px]">{host ? `Reading ${host}` : "Fills in from your site"}</p>
          <p className="text-[15px] leading-[20px] font-medium">Your brand kit</p>
        </div>
      </div>
      <div className="mt-ws-12 grid gap-ws-12">
        <Slot label="Logo"><span className="onboarding-shimmer block h-10 w-[120px] rounded-[10px]" /></Slot>
        <Slot label="Colors"><div className="flex gap-ws-5">{[0, 1, 2, 3].map((index) => <span key={index} className="onboarding-shimmer block size-14 rounded-full" />)}</div></Slot>
        <Slot label="Type"><span className="onboarding-shimmer-text text-[40px] leading-[44px] font-medium">Aa</span></Slot>
        <Slot label="Buttons"><div className="flex gap-ws-5"><span className="onboarding-shimmer block h-9 w-[120px] rounded-full" /><span className="onboarding-shimmer block h-9 w-[120px] rounded-full" /></div></Slot>
        <Slot label="Who buys"><div className="grid gap-ws-5"><span className="onboarding-shimmer block h-2 w-[280px] rounded-full" /><span className="onboarding-shimmer block h-2 w-[200px] rounded-full" /></div></Slot>
      </div>
    </div>
  );
}

function Slot({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-ws-5">
      <p className="onboarding-ink-muted text-[12px] leading-[16px]">{label}</p>
      {children}
    </div>
  );
}

/* ---------- 7. done ---------- */

const CONFETTI = ["#ff6a1a", "#6d28d9", "#0ea5e9", "#16a34a", "#e11d48", "#f59e0b", "#0a0a0a", "#4f46e5"];

/** A short burst over the whole screen when the kit is ready. Falls once and stays still after. */
export function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 90 }, (_, index) => {
    const seed = Math.sin(index * 12.9898) * 43758.5453;
    const rand = (k: number) => {
      const value = Math.sin(seed + k * 78.233) * 10000;
      return value - Math.floor(value);
    };
    return {
      left: rand(1) * 100,
      top: rand(2) * 100,
      color: CONFETTI[index % CONFETTI.length],
      rotate: Math.round(rand(3) * 360),
      delay: Math.round(rand(4) * 400),
      w: rand(5) > 0.5 ? 8 : 4,
      h: rand(6) > 0.5 ? 4 : 10,
    };
  }), []);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className="onboarding-confetti absolute rounded-[1px]"
          style={{ left: `${piece.left}%`, top: `${piece.top}%`, width: piece.w, height: piece.h, background: piece.color, ["--r" as string]: `${piece.rotate}deg`, animationDelay: `${piece.delay}ms` }}
        />
      ))}
    </div>
  );
}
