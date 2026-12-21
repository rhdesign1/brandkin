"use client";

import { type CSSProperties, type ReactNode } from "react";
import { Building03Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { Hi } from "@/components/hugeicon";
import type { BusinessProfile, Competitor } from "@/lib/generate/types";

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

/* ---------- art from Figma ---------- */

/**
 * The drawings of steps 04 to 12 are Figma's own illustrations, exported with a transparent
 * background and 60px of room for their shadows. Each sits on the 720×896 stage where Figma has it.
 */
function Art({ src, left, top, width, height, className = "" }: { src: string; left: number; top: number; width: number; height: number; className?: string }) {
  return <img src={src} alt="" width={width} height={height} draggable={false} className={`onboarding-art absolute select-none ${className}`} style={{ left, top, width, height }} />;
}

/* ---------- 1. goals (Figma 106:7609) ---------- */

/** Your brand as a blue folder, the goals as documents going into it. */
export function GoalsDrawing() {
  return <Stage><Art src="/onboarding/goal-folder.webp" left={182} top={217} width={340} height={380} /></Stage>;
}

/* ---------- 2. platforms (Figma 120:6672, 151:146) ---------- */

/** Your ad as a LinkedIn post, a Meta post or both, whichever the person picked; both until they pick. */
export function PlatformsDrawing({ platforms }: { platforms: string[] }) {
  const linkedin = platforms.includes("LinkedIn");
  const meta = platforms.includes("Meta");
  const art = linkedin && !meta
    ? { src: "/onboarding/platform-linkedin.webp", left: 151, top: 198, width: 420, height: 420 }
    : meta && !linkedin
      ? { src: "/onboarding/platform-meta.webp", left: 149, top: 208, width: 420, height: 400 }
      : { src: "/onboarding/platform-both.webp", left: 149, top: 208, width: 420, height: 400 };
  return <Stage><Art key={art.src} {...art} className="onboarding-art-swap" /></Stage>;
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

/* ---------- 4. your ads (Figma 145:147, 145:233) ---------- */

/** Your ads falling into the brand folder, and once something is dropped, tucked inside it. */
export function FoldersDrawing({ filled }: { filled: boolean }) {
  return (
    <Stage>
      <Art key={String(filled)} src={filled ? "/onboarding/ads-inside.webp" : "/onboarding/ads-falling.webp"} left={157} top={179} width={406} height={458} className="onboarding-art-swap" />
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

/** Your brand in the middle of the orbits (Figma 152:1438): a glass halo around a white disc with your logo. */
function BrandCentre({ logo }: { logo?: string | null }) {
  return (
    <div className="absolute flex w-[112px] flex-col items-center gap-[10px]" style={{ left: ORBIT_CENTER[0] - 56, top: ORBIT_CENTER[1] - 56 }}>
      <span className="onboarding-halo grid size-[112px] place-items-center rounded-full">
        <span className="onboarding-disc grid size-20 place-items-center overflow-hidden rounded-full">
          {logo ? <img src={logo} alt="" className="max-h-9 max-w-11 object-contain" /> : <Hi icon={Building03Icon} size={28} className="onboarding-ink-faint" />}
        </span>
      </span>
      <span className="onboarding-ink-muted text-[13px] leading-[18px] font-medium tracking-[-0.13px] whitespace-nowrap">Your brand</span>
    </div>
  );
}

/** Your brand in the middle, the competitors you keep on its orbits. Unticked ones fade out of the way. */
export function OrbitDrawing({ competitors, logo }: { competitors: Competitor[]; logo?: string | null }) {
  const shown = competitors.slice(0, ORBIT_SLOTS.length);
  return (
    <Stage>
      <Wires>
        {ORBIT_RINGS.map((r) => <circle key={r} cx={ORBIT_CENTER[0]} cy={ORBIT_CENTER[1]} r={r} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.5} />)}
      </Wires>
      {ORBIT_BUBBLES.map(([radius, angle], index) => (
        <OnOrbit key={index} radius={radius} angle={angle}>
          <span className="onboarding-orbit-bubble relative block size-8 rounded-full">
            <span className="absolute inset-[11px] rounded-full bg-[#bcd0fb]" />
          </span>
        </OnOrbit>
      ))}
      <BrandCentre logo={logo} />
      {shown.map((item, index) => {
        const [radius, angle] = ORBIT_SLOTS[index];
        const on = item.state !== "rejected";
        return (
          <OnOrbit key={item.name} radius={radius} angle={angle}>
            <span className={`onboarding-orbit-pill ${on ? "is-on" : ""}`} style={{ animationDelay: `${index * 60}ms` }}>
              <span className="grid size-[28px] shrink-0 place-items-center rounded-full text-[12px] leading-[16px] font-semibold text-white" style={{ background: on ? SWATCHES[index % SWATCHES.length] : "#c9ced8" }}>{item.name.slice(0, 1).toUpperCase()}</span>
              <span className="flex flex-col">
                <span className="text-[13px] leading-[18px] font-medium tracking-[-0.13px] whitespace-nowrap">{item.name}</span>
                <span className="text-[11px] leading-[14px] whitespace-nowrap text-[#808490]">{on ? (item.libraryAds ? `${item.libraryAds} ads` : "Watching") : "Not added"}</span>
              </span>
            </span>
          </OnOrbit>
        );
      })}
    </Stage>
  );
}

/* ---------- 6. source (Figma 120:6794) ---------- */

/** A website being read: the page stays still while the scanner sweeps up and down over it. */
export function ScanDrawing() {
  return (
    <Stage>
      <Art src="/onboarding/scan-site.webp" left={100} top={190} width={520} height={436} />
      <Art src="/onboarding/scan-beam.webp" left={100} top={190} width={520} height={436} className="onboarding-scan" />
    </Stage>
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
