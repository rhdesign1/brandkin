"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import {
  Briefcase01Icon,
  Building03Icon,
  Calendar03Icon,
  MetaIcon,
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
        <div className={`absolute inset-0 grid place-items-center ${interactive ? "overflow-y-auto p-ws-14" : "overflow-hidden"}`}>{panel}</div>
      </aside>
    </div>
  );
}

/* ---------- shared pieces ---------- */

/**
 * Figma's preview side is a 720×896 frame. Every drawing is placed on a canvas of that size with
 * the Figma coordinates, then centred in whatever room the panel has (at 1440×960 it fills it exactly).
 */
export function Stage({ children }: { children: ReactNode }) {
  return <div className="relative h-[896px] w-[720px] shrink-0">{children}</div>;
}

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
export function drop(x1: number, y1: number, busY: number, x2: number, y2: number): string {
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

/** A connector: solid once its end is picked, dashed while it waits. */
export function Wire({ d, on }: { d: string; on: boolean }) {
  return <path d={d} fill="none" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" className={`onboarding-wire ${on ? "is-on" : ""}`} />;
}

/** The wires of a drawing, on the stage's own coordinates. */
function Wires({ children }: { children: ReactNode }) {
  return <svg className="absolute inset-0" width={720} height={896} viewBox="0 0 720 896" fill="none">{children}</svg>;
}

/** Where the person is in the whole setup (Figma 31:95): a 16px bar for this step, 4px squares for the rest. */
export function FlowDots({ count, at }: { count: number; at: number }) {
  return (
    <div aria-hidden="true" className="mb-[28px] flex items-center gap-[4px]">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={`h-[4px] rounded-[2px] bg-ws-dynamic-primary-default transition-all duration-300 ${index === at ? "w-ws-9" : index < at ? "w-[4px]" : "w-[4px] opacity-[0.17]"}`} />
      ))}
    </div>
  );
}

/** The person's brand before we know what it looks like: a dashed tile, so a wide logo never has to fit a circle. */
export function BrandPlaceholder({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`flex w-20 flex-col items-center gap-ws-7 ${className}`} style={style}>
      <span className="onboarding-brand-tile grid size-20 place-items-center rounded-[20px]">
        <Hi icon={Building03Icon} size={28} className="onboarding-ink-faint" />
      </span>
      <span className="onboarding-ink-muted text-[13px] leading-[18px] font-medium whitespace-nowrap">Your brand</span>
    </div>
  );
}

/** A label on the drawing (Figma "Goal/…", "Platform/…"): white, 12px corners, faded until picked. */
function Pill({ icon, label, on, className = "", style }: { icon?: IconSvgElement; label: string; on: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={`onboarding-pill ${on ? "is-on" : ""} ${className}`} style={style}>
      {icon ? <Hi icon={icon} size={16} /> : null}
      {label}
    </span>
  );
}

/* ---------- 1. goals (Figma 31:78) ---------- */

const GOAL_ICON: Record<AdGoal, IconSvgElement> = {
  leads: UserAdd01Icon,
  demos: Calendar03Icon,
  signups: Rocket01Icon,
  sales: Money03Icon,
  awareness: Megaphone01Icon,
  events: Presentation01Icon,
  hiring: Briefcase01Icon,
};

/** Your brand fanning out to every goal, 68px apart around the panel's middle. Picked goals are solid, the rest wait faded. */
export function GoalsDrawing({ goals }: { goals: AdGoal[] }) {
  const middle = (AD_GOALS.length - 1) / 2;
  const yOf = (index: number) => 448 + (index - middle) * 68;
  return (
    <Stage>
      <Wires>
        {/* Faded wires first, so a picked wire is never drawn over by a dashed one. */}
        {[false, true].map((layer) => AD_GOALS.map((goal, index) => (goals.includes(goal.id) === layer
          ? <Wire key={goal.id} d={elbow(230, 448, 330, 400, yOf(index))} on={layer} />
          : null)))}
      </Wires>
      <BrandPlaceholder className="absolute" style={{ left: 150, top: 408 }} />
      {AD_GOALS.map((goal, index) => (
        <Pill key={goal.id} icon={GOAL_ICON[goal.id]} label={goal.label} on={goals.includes(goal.id)} className="absolute" style={{ left: 400, top: yOf(index) - 21 }} />
      ))}
    </Stage>
  );
}

/* ---------- 2. platforms (Figma 31:197) ---------- */

type Format = { label: string; x: number; y: number; w: number; h: number };
const PLATFORM_ROWS: { id: "LinkedIn" | "Meta"; icon: IconSvgElement; y: number; end: number; formats: Format[] }[] = [
  { id: "LinkedIn", icon: Linkedin01Icon, y: 348, end: 380, formats: [{ label: "1:1", x: 436, y: 320, w: 56, h: 56 }, { label: "1.91:1", x: 506, y: 323, w: 96, h: 50 }] },
  { id: "Meta", icon: MetaIcon, y: 548, end: 360, formats: [{ label: "1:1", x: 416, y: 520, w: 56, h: 56 }, { label: "4:5", x: 486, y: 516, w: 52, h: 65 }, { label: "9:16", x: 552, y: 511, w: 42, h: 75 }] },
];

/** One ad size: a frame with an image block and a caption line, its ratio under it. */
function FormatCard({ format }: { format: Format }) {
  const inner = format.w - 12;
  return (
    <>
      <span className="onboarding-format absolute rounded-[6px]" style={{ left: format.x, top: format.y, width: format.w, height: format.h }}>
        <span className="onboarding-format-image absolute top-[5px] left-[5px] rounded-[3px]" style={{ width: inner, height: Math.round((format.h - 2) * 0.47) }} />
        <span className="onboarding-format-line absolute left-[5px] h-[3px] rounded-[1.5px]" style={{ top: format.h - 11, width: Math.round(inner * 0.8) }} />
      </span>
      <span className="onboarding-ink-faint absolute -translate-x-1/2 text-[11px] leading-[14px] whitespace-nowrap" style={{ left: format.x + format.w / 2, top: format.y + format.h + 8 }}>{format.label}</span>
    </>
  );
}

/** Your brand to LinkedIn and Meta, each with the ad sizes it asks for. */
export function PlatformsDrawing({ platforms }: { platforms: string[] }) {
  return (
    <Stage>
      <Wires>
        {PLATFORM_ROWS.map((row) => {
          const on = platforms.includes(row.id);
          return (
            <g key={row.id}>
              <Wire d={elbow(152, 448, 212, 250, row.y)} on={on} />
              <Wire d={`M ${row.end} ${row.y} L ${row.formats[0].x - 8} ${row.y}`} on={false} />
            </g>
          );
        })}
      </Wires>
      <BrandPlaceholder className="absolute" style={{ left: 72, top: 408 }} />
      {PLATFORM_ROWS.map((row) => {
        const on = platforms.includes(row.id);
        return (
          <div key={row.id}>
            <Pill icon={row.icon} label={row.id} on={on} className="absolute" style={{ left: 250, top: row.y - 21 }} />
            <div className={`onboarding-fade ${on ? "is-on" : ""}`}>
              {row.formats.map((format) => <FormatCard key={format.label} format={format} />)}
            </div>
          </div>
        );
      })}
    </Stage>
  );
}

/* ---------- 3. sells to (Figma 31:270) ---------- */

/** Three people in overlapping circles, the right end of a company card. */
function Faces() {
  return (
    <span className="relative h-[20px] w-[44px] shrink-0">
      {["#d3dae9", "#dbe2f1", "#e0e7f7"].map((fill, index) => (
        <span key={fill} className="absolute top-0 size-[20px] rounded-full border-[1.5px] border-white" style={{ left: index * 12, background: fill }} />
      ))}
    </span>
  );
}

function CompanyCard({ faded, style }: { faded?: boolean; style: React.CSSProperties }) {
  return (
    <span className={`onboarding-card absolute flex h-[52px] w-[190px] items-center gap-[10px] px-ws-7 py-[10px] ${faded ? "opacity-60" : ""}`} style={style}>
      <span className="onboarding-skel size-7 shrink-0 rounded-[8px]" />
      <span className="flex min-w-0 flex-1 flex-col gap-[6px]">
        <span className="onboarding-skel-strong h-[6px] w-[72px] rounded-[3px]" />
        <span className="onboarding-skel h-[4px] w-[48px] rounded-[2px]" />
      </span>
      <Faces />
    </span>
  );
}

function PersonCard({ faded, style }: { faded?: boolean; style: React.CSSProperties }) {
  return (
    <span className={`onboarding-card absolute flex h-[52px] w-[150px] items-center gap-[10px] px-ws-7 py-[10px] ${faded ? "opacity-60" : ""}`} style={style}>
      <span className="onboarding-skel size-7 shrink-0 rounded-full" />
      <span className="flex min-w-0 flex-1 flex-col gap-[6px]">
        <span className="onboarding-skel-strong h-[6px] w-[64px] rounded-[3px]" />
        <span className="onboarding-skel h-[4px] w-[40px] rounded-[2px]" />
      </span>
    </span>
  );
}

/** Your brand to companies, people or both. A picked audience fans out to the buyers you would be talking to. */
export function SellsToDrawing({ sellsTo }: { sellsTo: BusinessProfile["sellsTo"] }) {
  const companies = sellsTo === "b2b" || sellsTo === "both";
  const people = sellsTo === "b2c" || sellsTo === "both";
  /* Figma places the two rows at 368 and 528. With both picked their card stacks would touch, so they part. */
  const both = companies && people;
  const rows = [
    { id: "companies", label: "Companies", icon: Building03Icon, y: both ? 308 : 368, end: 379, on: companies },
    { id: "people", label: "People", icon: UserGroupIcon, y: both ? 588 : 528, end: 357, on: people },
  ];
  const cardX = 443;
  return (
    <Stage>
      <Wires>
        {rows.map((row) => <Wire key={row.id} d={elbow(152, 448, 212, 250, row.y)} on={row.on} />)}
        {rows.map((row) => (row.on ? [-72, 0, 72].map((offset) => (
          <Wire key={`${row.id}${offset}`} d={elbow(row.end, row.y, (row.end + cardX) / 2, cardX, row.y + offset)} on={offset === 0} />
        )) : null))}
      </Wires>
      <BrandPlaceholder className="absolute" style={{ left: 72, top: 408 }} />
      {rows.map((row) => (
        <div key={row.id}>
          <Pill icon={row.icon} label={row.label} on={row.on} className="absolute" style={{ left: 250, top: row.y - 21 }} />
          {row.on ? [-72, 0, 72].map((offset) => (row.id === "companies"
            ? <CompanyCard key={offset} faded={offset !== 0} style={{ left: cardX, top: row.y + offset - 26 }} />
            : <PersonCard key={offset} faded={offset !== 0} style={{ left: cardX, top: row.y + offset - 26 }} />)) : null}
        </div>
      ))}
    </Stage>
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

const FOLDER_BACK = "M0.5 12.5C0.5 5.9 5.9 0.5 12.5 0.5H50C54 0.5 56.5 2 58.6 5L62 9.8C63.2 11.5 65 12.5 67 12.5H155.5C162.1 12.5 167.5 17.9 167.5 24.5V91.5C167.5 98.1 162.1 103.5 155.5 103.5H12.5C5.9 103.5 0.5 98.1 0.5 91.5V12.5Z";
const FOLDER_X = [80, 276, 472];
const FOLDER_Y = 480;

function Peek({ folder, asset, index, src }: { folder: FolderId; asset: BrandAsset; index: number; src: (asset: BrandAsset) => string }) {
  const tilt = [6, -3, 2][index] ?? 0;
  const base = "onboarding-peek absolute top-[-14px] size-14 overflow-hidden rounded-[6px]";
  const style = { left: 18 + index * 40, transform: `rotate(${tilt}deg)`, animationDelay: `${index * 70}ms` };
  if (folder === "images") return <span className={`${base} onboarding-card`} style={style}><img src={src(asset)} alt="" className="size-full object-cover" /></span>;
  if (folder === "videos") return <span className={`${base} grid place-items-center bg-[#16181d] text-white`} style={style}><Hi icon={PlayIcon} size={14} /></span>;
  return (
    <span className={`${base} onboarding-card flex flex-col gap-[5px] p-[9px]`} style={style}>
      {[30, 24, 28, 18].map((width, line) => <span key={line} className="onboarding-skel-strong h-[3px] rounded-full" style={{ width }} />)}
    </span>
  );
}

/** Your brand over three folders (Figma 11/12). What you drop lands in the right one and peeks out of it. */
export function FoldersDrawing({ assets, src }: { assets: BrandAsset[]; src: (asset: BrandAsset) => string }) {
  const grouped = useMemo(() => {
    const out: Record<FolderId, BrandAsset[]> = { images: [], videos: [], pdfs: [] };
    for (const asset of assets) out[folderOf(asset)].push(asset);
    return out;
  }, [assets]);
  return (
    <Stage>
      <BrandPlaceholder className="absolute" style={{ left: 320, top: 290 }} />
      {FOLDERS.map((folder, index) => (
        <svg key={folder.id} aria-hidden="true" className="absolute" style={{ left: FOLDER_X[index], top: FOLDER_Y }} width={168} height={104} viewBox="0 0 168 104" fill="none">
          <path d={FOLDER_BACK} fill="#E3EAFA" stroke="#D5DCEB" />
        </svg>
      ))}
      <Wires>
        {FOLDERS.map((folder, index) => {
          const x = FOLDER_X[index] + 84;
          return <Wire key={folder.id} d={drop(360, 410, 445, x, grouped[folder.id].length ? 520 : 492)} on />;
        })}
      </Wires>
      {FOLDERS.map((folder, index) => {
        const filled = grouped[folder.id].length > 0;
        const peeks = grouped[folder.id].slice(0, folder.id === "pdfs" ? 2 : 3);
        return (
          <div key={folder.id} className="absolute" style={{ left: FOLDER_X[index], top: FOLDER_Y, width: 168, height: 124 }}>
            {peeks.map((asset, at) => <Peek key={asset.key} folder={folder.id} asset={asset} index={at} src={src} />)}
            <span className="onboarding-card absolute inset-x-0 top-[40px] flex h-[84px] items-end gap-ws-5 rounded-[12px] px-[14px] pb-[12px]">
              <Hi icon={folder.icon} size={16} className={filled ? "text-[#3c3d46]" : "onboarding-ink-faint"} />
              <span className={`text-[14px] leading-[20px] font-medium ${filled ? "text-[#0f0f0f]" : "onboarding-ink-muted"}`}>{folder.label}</span>
            </span>
          </div>
        );
      })}
    </Stage>
  );
}

/* ---------- 5. competitors ---------- */

/**
 * Figma 13 draws the competitors on rings around your brand; here they travel along them.
 * Every ring fits inside the 720px stage, pill included, so none is cut at the panel's edge.
 * All of them turn at the same angular speed, so pills on neighbouring rings never run into each other.
 */
const ORBIT_CENTER: [number, number] = [360, 448];
const ORBIT_RINGS = [130, 210, 290];
/** Ring radius and starting angle (degrees, clockwise from three o'clock) for each competitor, in order. */
const ORBIT_SLOTS: [number, number][] = [
  [290, -15],
  [210, 120],
  [290, 75],
  [210, 210],
  [290, 165],
  [210, 300],
  [290, 255],
  [210, 30],
];
const ORBIT_BUBBLES: [number, number][] = [[130, -100], [130, 80], [210, 165], [290, 210]];
const SWATCHES = ["#0a0a0a", "#5e6ad2", "#0ea5e9", "#f97316", "#16a34a", "#ec4899", "#eab308", "#4f46e5"];

/** Puts its child on a ring at an angle, turning with the rest and staying upright. */
function OnOrbit({ radius, angle, children }: { radius: number; angle: number; children: ReactNode }) {
  const style = { left: ORBIT_CENTER[0], top: ORBIT_CENTER[1], "--orbit-r": `${radius}px`, "--orbit-a": `${angle}deg` } as CSSProperties;
  return (
    <span className="onboarding-orbit-arm absolute" style={style}>
      <span className="onboarding-orbit-upright absolute">{children}</span>
    </span>
  );
}

/** Your brand in the middle, the competitors you keep on its orbits (Figma 34:61). Unticked ones fade out of the way. */
export function OrbitDrawing({ competitors }: { competitors: Competitor[] }) {
  const shown = competitors.slice(0, ORBIT_SLOTS.length);
  return (
    <Stage>
      <Wires>
        {ORBIT_RINGS.map((r) => <circle key={r} cx={ORBIT_CENTER[0]} cy={ORBIT_CENTER[1]} r={r - 0.5} stroke="#D3DAE9" />)}
      </Wires>
      {ORBIT_BUBBLES.map(([radius, angle], index) => (
        <OnOrbit key={index} radius={radius} angle={angle}>
          <span className="onboarding-orbit-bubble relative block size-8 rounded-full">
            <span className="absolute inset-[11px] rounded-full bg-[#c5ccda]" />
          </span>
        </OnOrbit>
      ))}
      <BrandPlaceholder className="absolute" style={{ left: 320, top: 408 }} />
      {shown.map((item, index) => {
        const [radius, angle] = ORBIT_SLOTS[index];
        const on = item.state !== "rejected";
        return (
          <OnOrbit key={item.name} radius={radius} angle={angle}>
            <span className={`onboarding-orbit-pill ${on ? "is-on" : ""}`} style={{ animationDelay: `${index * 60}ms` }}>
              <span className="grid size-[28px] shrink-0 place-items-center rounded-full text-[12px] leading-[16px] font-semibold text-white" style={{ background: on ? SWATCHES[index % SWATCHES.length] : "#c9ced8" }}>{item.name.slice(0, 1).toUpperCase()}</span>
              <span className="flex flex-col">
                <span className="text-[13px] leading-[18px] font-medium whitespace-nowrap">{item.name}</span>
                <span className="text-[11px] leading-[14px] whitespace-nowrap text-[#808490]">{on ? (item.libraryAds ? `${item.libraryAds} ads` : "Watching") : "Not added"}</span>
              </span>
            </span>
          </OnOrbit>
        );
      })}
    </Stage>
  );
}

/* ---------- 6. source ---------- */

/** Before anything is read (Figma 31:45): the kit as grey slots, labelled with what will fill them, centred in the panel. */
export function KitSkeleton({ host }: { host?: string }) {
  return (
    <Stage>
      <div className="absolute inset-0 grid place-items-center">
      <div className="onboarding-kit-card flex w-[528px] flex-col gap-[20px] rounded-[16px] p-ws-12">
        <div className="flex items-center gap-ws-7">
          <span className="grid size-10 place-items-center rounded-[8px] bg-ws-dynamic-primary-default text-[16px] leading-[20px] font-medium text-ws-dynamic-on-primary-default">{(host || "A").slice(0, 1).toUpperCase()}</span>
          <div>
            <p className="text-[12px] leading-[16px] text-ws-static-subtle">{host ? `Reading ${host}` : "Fills in from your site"}</p>
            <p className="text-[15px] leading-[20px] font-medium">Your brand kit</p>
          </div>
        </div>
        <Slot label="Logo"><span className="block h-10 w-[120px] rounded-[8px] bg-[#f0f0f0]" /></Slot>
        <Slot label="Colors"><div className="flex gap-ws-5">{["#ececec", "#f0f0f0", "#f3f3f3", "#f5f5f5"].map((fill) => <span key={fill} className="block size-14 rounded-[10px]" style={{ background: fill }} />)}</div></Slot>
        <Slot label="Type"><span className="text-[40px] leading-[44px] font-medium text-[#d4d4d4]">Aa</span></Slot>
        <Slot label="Buttons"><div className="flex gap-ws-5"><span className="block h-9 w-[120px] rounded-[18px] bg-[#ececec]" /><span className="block h-9 w-[120px] rounded-[18px] bg-[#f3f3f3]" /></div></Slot>
        <div className="flex flex-col gap-ws-5">
          <p className="text-[12px] leading-[16px] font-medium text-ws-static-subtle">Who buys</p>
          {[280, 200, 240].map((width) => <span key={width} className="block h-2 rounded-[4px] bg-[#ececec]" style={{ width }} />)}
        </div>
      </div>
      </div>
    </Stage>
  );
}

function Slot({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[10px]">
      <p className="text-[12px] leading-[16px] font-medium text-ws-static-subtle">{label}</p>
      {children}
    </div>
  );
}

/* ---------- 7. done ---------- */

/** A short burst over the whole screen when the kit is ready: Figma 34:157's own confetti, falling once and staying still after. */
export function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <img src="/onboarding/confetti.svg" alt="" className="absolute top-[7.8%] left-[1.6%] h-[87.7%] w-[94%]" />
    </div>
  );
}
