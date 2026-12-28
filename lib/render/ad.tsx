// The tests run this file without the compiler that adds React by itself.
import React, { type CSSProperties, type ReactNode } from "react";
import { fontStack } from "@/lib/generate/font-stack";
import { iconPicture } from "@/lib/generate/ad-icon-art";
import { adLogo } from "@/lib/generate/ad-logo";
import { contrast, luminance } from "@/lib/generate/kit-shape";
import { safeGradient } from "@/lib/generate/paint";
import { darkGround, INK, safeTracking } from "@/lib/generate/templates";
import type { AdSpec, Chart, Screen } from "@/lib/render/design";
import { FAMILIES, type FamilyId } from "@/lib/render/families";
import { arrange, canvasOf, contentOf, near, type Group, type Part, type Px, type Tone, type Under, type ZoneLayout } from "@/lib/render/layout";
import { isTall } from "@/lib/render/zones";

/*
 * One ad, drawn at its real size in pixels. The preview shows this same markup scaled down and the export photographs it, so
 * the file is what the person sees. No hooks and no classes: it is also turned into plain HTML on the server. Text that may
 * shrink carries data-fit (see lib/render/fit.ts); data-role names each text for the checks.
 */

type Ground = { css: string; base: string; ink: string; accent: string; onAccent: string; photo?: boolean; /** A gradient: brighter in places than its base. */ uneven?: boolean };

type Ctx = {
  spec: AdSpec;
  w: number;
  h: number;
  /** One hundredth of the shorter side, a little more on very wide and very tall ads. */
  u: number;
  /** Sizes at 1080 px wide, brought to this width. */
  px: (at1080: number) => number;
  wide: boolean;
  tall: boolean;
  /** Wide enough to set two halves side by side: square and wider. */
  beside: boolean;
  pad: { top: number; right: number; bottom: number; left: number };
  ground: Ground;
  radius: number;
};

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (value: string | null | undefined, fallback: string) => (value && HEX.test(value) ? value : fallback);
/** White or near black, for text on a colour: white while it can be read, since that is how sites use their colours. */
const readable = (bg: string) => (contrast(bg, "#ffffff") >= 3 ? "#ffffff" : INK);

/** A colour that carries small white text. A brand's orange or sky blue is taken down just as far as reading needs. */
function carrying(color: string): string {
  if (readable(color) !== "#ffffff") return color;
  for (let share = 0; share <= 0.3; share += 0.02) {
    const deeper = mix("#000000", color, share);
    if (contrast(deeper, "#ffffff") >= 4.6) return deeper;
  }
  return color;
}
const isLight = (color: string) => luminance(color) > 0.55;

/** One colour laid over another: a quiet surface or a hairline that belongs to the ground it is on. */
function mix(over: string, under: string, share: number): string {
  const at = (value: string, start: number) => parseInt(value.slice(start, start + 2), 16);
  return `#${[1, 3, 5].map((start) => Math.round(at(over, start) * share + at(under, start) * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

function groundOf(spec: AdSpec, kind = spec.params.ground): Ground {
  const bg = hex(spec.colors.bg, "#ffffff");
  const fg = hex(spec.colors.fg, INK);
  const accent = hex(spec.colors.accent, INK);
  const on = (css: string, base: string, ink: string): Ground => {
    const own = contrast(accent, base) >= 3 ? carrying(accent) : ink;
    return { css, base, ink, accent: own, onAccent: readable(own) };
  };
  if (kind === "full") {
    const gradient = safeGradient(spec.colors.ground);
    // Without a gradient the ad stands on one colour: the one the brand's own ads stand on where that is known, else its accent.
    const flat = hex(spec.colors.groundBase, accent);
    const base = gradient ? flat : carrying(flat);
    return { ...on(gradient ? `${gradient}, ${base}` : base, base, gradient ? hex(spec.colors.groundText, readable(base)) : readable(base)), uneven: Boolean(gradient) };
  }
  if (kind === "dark") {
    const base = darkGround({ bg, fg, accent });
    return on(base, base, "#ffffff");
  }
  return on(bg, bg, contrast(fg, bg) >= 4.5 ? fg : readable(bg));
}

/** The brand's full colour on a small panel. Reading text sits on it, so a gradient is taken a shade away from its text. */
function panelOf(spec: AdSpec): Ground {
  const ground = groundOf(spec, spec.params.ground === "full" ? "page" : "full");
  if (!ground.uneven) return ground;
  const veil = isLight(ground.ink) ? "rgb(0 0 0 / 0.18)" : "rgb(255 255 255 / 0.18)";
  return { ...ground, css: `linear-gradient(${veil}, ${veil}), ${ground.css}` };
}

const PHOTO: Ground = { css: INK, base: INK, ink: "#ffffff", accent: "#ffffff", onAccent: INK, photo: true };

type TextProps = { c: Ctx; role: string; /** The part of the ad this text is, as lib/render/edit.ts names it. */ zone?: string; size: number; min?: number; font?: "display" | "text"; weight?: number; style?: CSSProperties; children: ReactNode };

/** One text that may shrink to stay whole. `size` is in units, `min` in pixels at 1080 wide. */
function Text({ c, role, zone, size, min, font = "text", weight, style, children }: TextProps) {
  const kit = c.spec.brand[font];
  const heavy = weight ?? (font === "display" ? kit?.weight ?? 600 : 400);
  const from = Math.max(size * c.u, c.px(min ?? (font === "display" ? 40 : 28)));
  const least = Math.min(from, c.px(min ?? (font === "display" ? 40 : 28)));
  return (
    <div
      data-fit=""
      data-role={role}
      data-zone={zone}
      data-size={from.toFixed(2)}
      data-min={least.toFixed(2)}
      style={{
        fontFamily: fontStack(kit?.family),
        letterSpacing: font === "display" ? safeTracking(kit) ?? "-0.02em" : "-0.005em",
        fontWeight: heavy,
        fontSize: from,
        lineHeight: font === "display" ? 1.04 : 1.36,
        textWrap: font === "display" ? "balance" : "pretty",
        whiteSpace: "pre-line",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Headline({ c, size, min, style, children, role = "headline", zone = "headline", weight }: { c: Ctx; size: number; min?: number; style?: CSSProperties; children?: ReactNode; role?: string; zone?: string; weight?: number }) {
  const { params, headline } = c.spec;
  return (
    <Text c={c} role={role} zone={zone} font="display" size={size * params.scale} min={min} weight={weight} style={{ textAlign: params.align, textTransform: params.upper ? "uppercase" : undefined, ...style }}>
      {children ?? headline}
    </Text>
  );
}

function Body({ c, size = 3.7, color, style }: { c: Ctx; size?: number; color?: string; style?: CSSProperties }) {
  if (!c.spec.body) return null;
  return <Text c={c} role="body" zone="body" size={size} style={{ textAlign: c.spec.params.align, color: color ?? soft(c.ground), maxWidth: "34em", ...style }}>{c.spec.body}</Text>;
}

/** Quieter than the headline and still readable: at least 4.5 to 1 on its ground. */
function soft(ground: Ground, share = 0.72): string {
  if (ground.uneven || ground.photo) return ground.ink;
  for (let step = share; step < 1; step += 0.07) {
    const color = mix(ground.ink, ground.base, step);
    if (contrast(color, ground.base) >= 5) return color;
  }
  return ground.ink;
}

/** The place a group of texts has. Whatever is in it shrinks together until it fits. */
function Fit({ anchor, align, gap, fill, style, children }: { anchor: "top" | "middle" | "bottom"; align?: "left" | "center"; gap: number; /** Spreads what is in it over the whole place. */ fill?: boolean; style?: CSSProperties; children: ReactNode }) {
  return (
    <div data-fit-box="" style={{ display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0, flex: "1 1 0", justifyContent: anchor === "top" ? "flex-start" : anchor === "bottom" ? "flex-end" : "center", ...style }}>
      <div data-fit-inner="" style={{ display: "flex", flexDirection: "column", alignItems: align === "center" ? "center" : "stretch", gap, minWidth: 0, ...(fill ? { flex: "1 0 auto" } : {}) }}>{children}</div>
    </div>
  );
}

function Logo({ c, ground = c.ground, size = 5, align = "left" }: { c: Ctx; ground?: Ground; size?: number; align?: "left" | "center" | "right" }) {
  const { brand } = c.spec;
  const mark = adLogo(brand.logo, isLight(ground.ink));
  const place: CSSProperties = { flex: "0 0 auto", alignSelf: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start" };
  // One box for every logo: a long wordmark fills its width, a compact mark its height, so both read as the same size.
  if (mark?.chip) return <img data-logo="" data-what="logo" src={mark.src} alt={brand.name} style={{ ...place, height: size * 1.55 * c.u, maxWidth: "46%", objectFit: "contain", background: "#ffffff", padding: `${1.2 * c.u}px ${1.8 * c.u}px`, borderRadius: Math.min(c.radius, 1.6 * c.u), boxSizing: "border-box" }} />;
  if (mark) return <img data-logo="" data-what="logo" src={mark.src} alt={brand.name} style={{ ...place, height: size * 1.25 * c.u, width: size * 5 * c.u, maxWidth: "60%", objectFit: "contain", objectPosition: align }} />;
  return brand.name ? <span data-logo="" style={{ ...place, fontFamily: fontStack(brand.display?.family ?? brand.text?.family), fontSize: size * 0.86 * c.u, lineHeight: 1.25, fontWeight: 650, letterSpacing: "-0.02em", color: ground.ink, whiteSpace: "nowrap" }}>{brand.name}</span> : null;
}

function Cta({ c, ground = c.ground, align = "left" }: { c: Ctx; ground?: Ground; align?: "left" | "center" | "right" }) {
  const { cta, brand: { button, text } } = c.spec;
  if (!cta) return null;
  const outline = button.treatment === "outline";
  let fill = ground.photo ? "#ffffff" : hex(button.fill, ground.accent);
  // A button the colour of what it stands on disappears: it takes the text colour instead.
  if (contrast(fill, ground.base) < 1.8) fill = ground.ink;
  if (!ground.photo && contrast(button.text, fill) < 4.5) fill = carrying(fill);
  const label = outline ? ground.ink : HEX.test(button.text) && fill.toLowerCase() === button.fill?.toLowerCase() && contrast(button.text, fill) >= 4.5 ? button.text : readable(fill);
  return (
    <div data-role="cta" data-zone="cta" style={{ flex: "0 0 auto", alignSelf: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start", display: "inline-flex", alignItems: "center", whiteSpace: "nowrap", fontFamily: fontStack(text?.family), fontSize: Math.max(3.4 * c.u, c.px(28)), lineHeight: 1.2, fontWeight: 550, letterSpacing: "-0.01em", padding: `${1.9 * c.u}px ${3.4 * c.u}px`, background: outline ? "transparent" : fill, color: label, border: outline ? `${Math.max(2, 0.22 * c.u)}px solid ${ground.ink}` : "none", borderRadius: button.shape === "pill" ? 999 : button.shape === "square" ? 0 : Math.min(button.radiusPx, 14) * 0.32 * c.u, textTransform: button.casing === "upper" ? "uppercase" : undefined }}>
      {cta}
      {/* The arrow is drawn, not typed: a font without the sign prints an empty box in its place. */}
      {button.hasIcon ? (
        <svg aria-hidden="true" data-what="arrow" viewBox="0 0 24 24" fill="none" style={{ width: "0.95em", height: "0.95em", marginLeft: "0.32em", flex: "0 0 auto", display: "block" }}>
          <path d="M4.5 12h15M13.5 6l6 6-6 6" stroke={label} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
    </div>
  );
}

/** The whole canvas on its ground. */
function Sheet({ c, ground = c.ground, children }: { c: Ctx; ground?: Ground; children: ReactNode }) {
  return <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: ground.css, color: ground.ink }}><Decoration c={c} ground={ground} />{children}</div>;
}

/** The part text may use, inside the margins and what the app covers. */
function Area({ c, gap = 0, row, style, children }: { c: Ctx; gap?: number; row?: boolean; style?: CSSProperties; children: ReactNode }) {
  const { pad } = c;
  return <div style={{ position: "absolute", top: pad.top, right: pad.right, bottom: pad.bottom, left: pad.left, display: "flex", flexDirection: row ? "row" : "column", gap, minWidth: 0, ...style }}>{children}</div>;
}

function Decoration({ c, ground }: { c: Ctx; ground: Ground }) {
  const kind = c.spec.params.decoration;
  if (kind === "none" || ground.photo) return null;
  const line = mix(ground.ink, ground.base, 0.1);
  if (kind === "grid") {
    const step = 9 * c.u;
    const mask = "radial-gradient(75% 75% at 50% 50%, #000 0%, transparent 100%)";
    return <div data-shot="Grid" aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`, backgroundSize: `${step}px ${step}px`, backgroundPosition: "50% 50%", maskImage: mask, WebkitMaskImage: mask }} />;
  }
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
      {[46, 74, 102, 130].map((size) => <div key={size} style={{ position: "absolute", right: -size * 0.42 * c.u, bottom: -size * 0.42 * c.u, width: size * c.u, height: size * c.u, borderRadius: "50%", border: `2px solid ${line}`, boxSizing: "border-box" }} />)}
    </div>
  );
}

/** The generated picture, or the channels and tools the ad names as icons. The brand's colour where there is neither. */
function Picture({ c, style }: { c: Ctx; style?: CSSProperties }) {
  const { icons, image, colors } = c.spec;
  if (c.spec.extras.chart) return <ChartView c={c} chart={c.spec.extras.chart} style={style} />;
  if (icons.length) {
    const { background, markup } = iconPicture(icons, colors);
    return <div data-shot="Picture" aria-hidden="true" style={{ position: "relative", overflow: "hidden", containerType: "size", background, ...style }} dangerouslySetInnerHTML={{ __html: markup }} />;
  }
  const { focal } = c.spec.media;
  if (image) return <img data-what="picture" src={image} alt="" style={{ display: "block", objectFit: "cover", ...(focal ? { objectPosition: `${focal.x * 100}% ${focal.y * 100}%` } : {}), minWidth: 0, minHeight: 0, ...style }} />;
  return <div aria-hidden="true" style={{ background: groundOf(c.spec, "full").css, ...style }} />;
}

/** The picture did not come: the words get the whole ad, not half of it beside an empty panel. */
const bare = (c: Ctx) => !c.spec.image && !c.spec.icons.length && !c.spec.extras.chart;

/**
 * One true number as a line: the brand's line goes up or down to it, and how things were stays level beside it. There are
 * no axes and no other values, so the drawing says only what the number says. It stands on the ad's own ground. The lines
 * are one picture in an exported file; the number and its words stay text.
 */
function ChartView({ c, chart, style }: { c: Ctx; chart: Chart; style?: CSSProperties }) {
  const ground = c.ground;
  const up = chart.shape !== "down";
  const line = contrast(ground.accent, ground.base) >= 2.4 ? ground.accent : ground.ink;
  const quiet = mix(ground.ink, ground.base, 0.46);
  const small = Math.max(2.5 * c.u, c.px(26));
  const dot = 2.2 * c.u;
  const stroke = Math.max(3, 0.62 * c.u);
  // Shares of the plot. Both lines start together; the brand's ends at the far edge, where its number stands.
  const [high, low] = [5, 95];
  const brand = up ? `M0 ${low} C52 ${low} 80 ${low - 22} 100 ${high}` : `M0 ${high} C20 ${high + 52} 48 ${low} 100 ${low}`;
  const level = up ? low : high;
  const end = up ? high : low;
  const caps: CSSProperties = { fontFamily: fontStack(c.spec.brand.text?.family), fontSize: small, lineHeight: 1.25, fontWeight: 500, letterSpacing: "0.06em", textTransform: "uppercase" };
  const number = (
    <div style={{ flex: "0 0 auto", display: "flex", flexDirection: "column", alignItems: "flex-end", textAlign: "right", gap: 0.6 * c.u, minWidth: 0 }}>
      <div data-role="stat" data-zone="chart.figure" style={{ fontFamily: fontStack(c.spec.brand.display?.family ?? c.spec.brand.text?.family), fontSize: 7.4 * c.u, lineHeight: 1, fontWeight: heavy(c, 500), letterSpacing: "-0.02em", color: ground.ink, whiteSpace: "nowrap" }}>{chart.figure}</div>
      {chart.label ? <div data-role="eyebrow" data-zone="chart.label" style={{ ...caps, color: contrast(line, ground.base) >= 4.5 ? line : ground.ink, maxWidth: "24em" }}>{chart.label}</div> : null}
    </div>
  );
  const before = chart.base ? <div data-role="eyebrow" data-zone="chart.base" style={{ ...caps, flex: "0 0 auto", alignSelf: "flex-start", color: soft(ground, 0.7) }}>{chart.base}</div> : null;
  const mark = (y: number, color: string, filled: boolean) => <div aria-hidden="true" style={{ position: "absolute", right: -dot / 2, top: `calc(${y}% - ${dot / 2}px)`, width: dot, height: dot, borderRadius: "50%", boxSizing: "border-box", background: filled ? color : ground.base, border: `${Math.max(2, 0.3 * c.u)}px solid ${color}` }} />;
  return (
    <div data-chart={chart.shape} style={{ display: "flex", flexDirection: "column", gap: 1.6 * c.u, minWidth: 0, minHeight: 0, boxSizing: "border-box", paddingRight: dot / 2, ...style, borderRadius: 0 }}>
      {up ? number : before}
      <div style={{ position: "relative", flex: "1 1 0", minHeight: 0 }}>
        <div data-shot="Chart" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", display: "block" }}>
            <path d={`M0 ${end} H100`} stroke={mix(ground.ink, ground.base, 0.2)} strokeWidth={Math.max(1.5, 0.16 * c.u)} strokeDasharray={`${0.3 * c.u} ${0.9 * c.u}`} fill="none" vectorEffect="non-scaling-stroke" />
            <path d={`M0 ${level} H100`} stroke={quiet} strokeWidth={Math.max(2, 0.34 * c.u)} strokeDasharray={`${1.4 * c.u} ${1.1 * c.u}`} strokeLinecap="round" fill="none" vectorEffect="non-scaling-stroke" />
            <path d={brand} stroke={line} strokeWidth={stroke} strokeLinecap="round" fill="none" vectorEffect="non-scaling-stroke" />
          </svg>
          {mark(level, quiet, false)}
          {mark(end, line, true)}
        </div>
      </div>
      {up ? before : number}
    </div>
  );
}

function Mark({ c, kind, color, size = 4.4 }: { c: Ctx; kind: "yes" | "no"; color: string; size?: number }) {
  const side = size * c.u;
  return (
    <svg aria-hidden="true" width={side} height={side} viewBox="0 0 24 24" fill="none" style={{ flex: "0 0 auto", display: "block" }}>
      <path d={kind === "yes" ? "M5 12.6 10 17.4 19 7" : "M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"} stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const shadow = (c: Ctx) => `0 ${0.4 * c.u}px ${1.2 * c.u}px rgba(10,12,20,0.08), 0 ${2.4 * c.u}px ${6 * c.u}px rgba(10,12,20,0.16)`;
const hairline = (ground: Ground, share = 0.14) => mix(ground.ink, ground.base, share);

/** The brand's own screen, cut to the detail that matters. Never a drawn one. */
function ScreenView({ c, screen, width, height, style }: { c: Ctx; screen: Screen; width: number; height: number; style?: CSSProperties }) {
  const focus = screen.focus ?? { x: 0, y: 0, w: 1, h: 1 };
  const shape = screen.width / screen.height;
  // A large capture shrunk to fit cannot be read at ad size: it is drawn at nine tenths of its own size or more, from the
  // detail on, and runs off the window's edge. A phone's screen always shows whole in its phone.
  const readable = c.spec.params.frame !== "phone" && screen.width >= 1400 ? screen.width * 0.9 : 0;
  // Wide enough that the detail fills the window, tall enough that the window is never empty, and no closer than the file is sharp.
  const shown = Math.max(width, height * shape, readable, Math.min(width / focus.w, screen.width * 1.4));
  const tall = shown / shape;
  // A detail wider than the window starts at its left edge, where its text starts.
  const start = focus.w * shown > width ? focus.x * shown : (focus.x + focus.w / 2) * shown - width / 2;
  const left = Math.min(shown - width, Math.max(0, start));
  const top = Math.min(Math.max(0, tall - height), Math.max(0, focus.y * tall - (focus.h * tall < height ? (height - focus.h * tall) / 2 : 0)));
  return (
    <div style={{ position: "relative", overflow: "hidden", width, height, ...style }}>
      <img data-what="screenshot" src={screen.src} alt="" style={{ position: "absolute", display: "block", width: shown, height: tall, left: -left, top: -top, maxWidth: "none" }} />
    </div>
  );
}

function Framed({ c, screen, width, height }: { c: Ctx; screen: Screen; width: number; height: number }) {
  const { frame } = c.spec.params;
  const edge = Math.max(2, 0.18 * c.u);
  if (frame === "none") return <ScreenView c={c} screen={screen} width={width} height={height} />;
  if (frame === "phone") {
    const rim = 1.4 * c.u;
    const w = Math.min(width, height * 0.62);
    return <div style={{ width: w, height, boxSizing: "border-box", padding: `${rim}px ${rim}px 0`, background: "#0c0d10", borderRadius: `${6 * c.u}px ${6 * c.u}px 0 0`, boxShadow: shadow(c), margin: "0 auto" }}><ScreenView c={c} screen={screen} width={w - rim * 2} height={height - rim} style={{ borderRadius: `${4.8 * c.u}px ${4.8 * c.u}px 0 0` }} /></div>;
  }
  const bar = frame === "browser" ? 4.2 * c.u : 0;
  const r = Math.max(c.radius, 1.6 * c.u);
  return (
    <div style={{ width, height, boxSizing: "border-box", overflow: "hidden", background: "#ffffff", border: `${edge}px solid ${hairline(c.ground, 0.16)}`, borderRadius: r, boxShadow: shadow(c) }}>
      {bar ? <div style={{ height: bar, display: "flex", alignItems: "center", gap: 0.9 * c.u, padding: `0 ${1.6 * c.u}px`, background: "#f1f1f3", boxSizing: "border-box" }}>{[0, 1, 2].map((dot) => <span key={dot} style={{ width: 1.2 * c.u, height: 1.2 * c.u, borderRadius: "50%", background: "#d0d0d6" }} />)}</div> : null}
      <ScreenView c={c} screen={screen} width={width - edge * 2} height={height - edge * 2 - bar} />
    </div>
  );
}

/** A result as a small card: what happened, and one line about it. */
function NoteCard({ c, style }: { c: Ctx; style?: CSSProperties }) {
  const note = c.spec.extras.note;
  if (!note) return null;
  const page = groundOf(c.spec, "page");
  const card: Ground = isLight(page.base) ? page : { ...page, css: "#ffffff", base: "#ffffff", ink: INK, accent: contrast(page.accent, "#ffffff") >= 2 ? page.accent : INK, onAccent: "#ffffff" };
  return (
    <div data-fit-box="" style={{ flex: "0 0 auto", alignSelf: "flex-start", background: card.css, color: card.ink, borderRadius: Math.max(c.radius, 1.8 * c.u), padding: `${2.8 * c.u}px ${3.6 * c.u}px ${2.8 * c.u}px ${2.8 * c.u}px`, boxShadow: shadow(c), boxSizing: "border-box", ...style }}>
      <div data-fit-inner="" style={{ display: "flex", alignItems: "center", gap: 2.6 * c.u }}>
        <span style={{ width: 8 * c.u, height: 8 * c.u, borderRadius: "50%", background: card.accent, display: "grid", placeItems: "center", flex: "0 0 auto" }}><Mark c={c} kind="yes" color={card.onAccent} /></span>
        <div style={{ minWidth: 0 }}>
          <Text c={c} role="note" zone="note.title" size={3.9} weight={600} style={{ lineHeight: 1.2 }}>{note.title}</Text>
          {note.detail ? <Text c={c} role="body" zone="note.detail" size={3} style={{ color: soft(card), marginTop: 0.4 * c.u }}>{note.detail}</Text> : null}
        </div>
      </div>
    </div>
  );
}

/** A short line is set larger than a long one. */
const sized = (c: Ctx, short: number, middle: number, long: number) => (c.spec.headline.length <= 32 ? short : c.spec.headline.length <= 64 ? middle : long);
const heavy = (c: Ctx, least = 600) => Math.max(c.spec.brand.display?.weight ?? 600, least);

const DRAW: Record<FamilyId, (c: Ctx) => ReactNode> = {
  photo_overlay(c) {
    const { image, params } = c.spec;
    if (!image) return DRAW.poster({ ...c, ground: groundOf(c.spec, "full") });
    const dark = (from: number, to: number) => `rgba(8,9,14,${from}) 0%, rgba(8,9,14,${to})`;
    const scrim = params.anchor === "top"
      ? `linear-gradient(180deg, ${dark(0.82, 0.62)} 34%, rgba(8,9,14,0) 68%), linear-gradient(0deg, ${dark(0.6, 0)} 26%)`
      : params.anchor === "middle"
        ? "linear-gradient(rgba(8,9,14,0.56), rgba(8,9,14,0.56))"
        : `linear-gradient(0deg, ${dark(0.86, 0.62)} 36%, rgba(8,9,14,0) 72%), linear-gradient(180deg, ${dark(0.5, 0)} 24%)`;
    const top = params.anchor === "top";
    // An object on a calm ground of its own needs no veil: the words stand on the calm part in the ink that reads there.
    const { plain } = c.spec.media;
    const brand = hex(c.spec.colors.accent, INK);
    const light: Ground = { css: "#ffffff", base: "#ffffff", ink: INK, accent: contrast(brand, "#ffffff") >= 3 ? brand : INK, onAccent: "#ffffff", photo: true };
    const on = plain === "light" ? light : PHOTO;
    const words = <Fit anchor={params.anchor} align={params.align} gap={3.6 * c.u}><Headline c={c} size={sized(c, 10.4, 9, 7.8)} weight={heavy(c)} style={plain ? { color: on.ink } : undefined} /></Fit>;
    return (
      <Sheet c={c} ground={on}>
        <Picture c={c} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        {plain ? null : <div style={{ position: "absolute", inset: 0, background: scrim }} />}
        <Area c={c} gap={4 * c.u}>
          {top ? words : <Logo c={c} ground={on} align={params.align} />}
          {top ? <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} ground={on} /><Cta c={c} ground={on} /></div> : <>{words}<Cta c={c} ground={on} align={params.align} /></>}
        </Area>
      </Sheet>
    );
  },

  photo_card(c) {
    const { image, extras: { note } } = c.spec;
    if (!image) return DRAW.stack(c);
    return (
      <Sheet c={c} ground={PHOTO}>
        <Picture c={c} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(8,9,14,0.8) 0%, rgba(8,9,14,0.58) 36%, rgba(8,9,14,0) 66%)" }} />
        <Area c={c} gap={3.6 * c.u}>
          <Logo c={c} ground={PHOTO} />
          <Fit anchor="top" gap={0} style={{ flex: "1 1 0" }}><Headline c={c} size={8.6} weight={heavy(c)} style={{ textAlign: "left" }} /></Fit>
          {note ? <NoteCard c={c} style={{ maxWidth: c.wide ? "62%" : "88%" }} /> : <Cta c={c} ground={PHOTO} />}
        </Area>
      </Sheet>
    );
  },

  split(c) {
    if (bare(c)) return DRAW.headline(c);
    const { params } = c.spec;
    const row = c.beside;
    const share = Math.min(params.share, row ? 0.54 : 0.52);
    const first = params.side === "start";
    const inner = 5.6 * c.u;
    const picture = <Picture key="picture" c={c} style={{ flex: `0 0 ${share * 100}%`, [row ? "height" : "width"]: "100%", [row ? "width" : "height"]: `${share * 100}%` }} />;
    const words = (
      <div key="words" style={{ flex: "1 1 0", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: 3 * c.u, paddingTop: row || !first ? Math.max(inner, c.pad.top) : inner, paddingBottom: row || first ? Math.max(inner, c.pad.bottom) : inner, paddingLeft: Math.max(inner, row && first ? inner : c.pad.left), paddingRight: Math.max(inner, row && !first ? inner : c.pad.right), boxSizing: "border-box" }}>
        <Logo c={c} size={4.6} />
        <Fit anchor={row ? "middle" : "top"} align={params.align} gap={2.6 * c.u}><Headline c={c} size={row ? sized(c, 8, 7, 6) : sized(c, 9, 7.8, 7)} /><Body c={c} size={3.6} /></Fit>
        <Cta c={c} align={params.align} />
      </div>
    );
    return <Sheet c={c}><div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: row ? "row" : "column" }}>{first ? [picture, words] : [words, picture]}</div></Sheet>;
  },

  stack(c) {
    if (bare(c)) return DRAW.headline(c);
    const share = Math.min(0.56, Math.max(0.4, c.spec.params.share + (c.tall ? 0.06 : 0)));
    // On a tall ad the picture runs down under the app's own buttons; the text stays above them.
    return (
      <Sheet c={c}>
        <Area c={c} gap={3.4 * c.u} style={c.tall ? { bottom: c.pad.left } : undefined}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor={c.beside ? "top" : "middle"} align={c.spec.params.align} gap={2.4 * c.u}><Headline c={c} size={sized(c, 9, 8, 7)} /><Body c={c} /></Fit>
          <Picture c={c} style={{ flex: "0 0 auto", width: "100%", height: `${share * 100}%`, borderRadius: Math.max(c.radius, 1.6 * c.u) }} />
        </Area>
      </Sheet>
    );
  },

  headline(c) {
    const { params } = c.spec;
    return (
      <Sheet c={c}>
        <Area c={c} gap={4 * c.u}>
          <Logo c={c} align={params.align} size={5.4} />
          <Fit anchor={params.anchor} align={params.align} gap={3.4 * c.u}><Headline c={c} size={sized(c, 12, 10, 8.4)} /><Body c={c} size={4} /></Fit>
          <Cta c={c} align={params.align} />
        </Area>
      </Sheet>
    );
  },

  poster(c) {
    const { headline, params, body } = c.spec;
    const longest = Math.max(...headline.split(/\s+/).map((word) => word.length), 1);
    // As large as the longest word allows; the fit then brings it down until every line has its place.
    const size = Math.min(26, ((c.w - c.pad.left - c.pad.right) / c.u) / (longest * 0.56), 31 - headline.length * 0.2);
    return (
      <Sheet c={c}>
        <Area c={c} gap={4 * c.u}>
          <Logo c={c} align={params.align} />
          <Fit anchor={params.anchor} align={params.align} gap={0}><Headline c={c} size={Math.max(10, size)} weight={heavy(c)} style={{ lineHeight: 0.96, letterSpacing: "-0.035em" }} /></Fit>
          <div data-fit-box="" style={{ flex: "0 0 auto" }}>
            <div data-fit-inner="" style={{ display: "flex", alignItems: "flex-end", justifyContent: params.align === "center" ? "center" : "space-between", gap: 4 * c.u }}>
              {body && params.align !== "center" ? <Body c={c} size={3.4} color={soft(c.ground, 0.84)} style={{ maxWidth: "24em" }} /> : null}<Cta c={c} />
            </div>
          </div>
        </Area>
      </Sheet>
    );
  },

  stat(c) {
    const { extras: { stat }, params } = c.spec;
    if (!stat) return DRAW.poster(c);
    const room = (c.w - c.pad.left - c.pad.right) / c.u;
    const size = Math.min(c.tall ? 40 : 36, room / (stat.figure.length * 0.6));
    return (
      <Sheet c={c}>
        <Area c={c} gap={4 * c.u}>
          <Logo c={c} align={params.align} />
          <Fit anchor={params.anchor} align={params.align} gap={2.6 * c.u}>
            <Text c={c} role="stat" zone="stat.figure" font="display" size={size} min={120} weight={heavy(c, 650)} style={{ lineHeight: 0.9, letterSpacing: "-0.05em", color: c.ground.accent, whiteSpace: "nowrap", textAlign: params.align, marginLeft: params.align === "left" ? "-0.04em" : undefined }}>{stat.figure}</Text>
            <Headline c={c} zone="stat.label" size={6.8} style={{ lineHeight: 1.12 }}>{stat.label || c.spec.headline}</Headline>
            {/* The number and what it measures say nothing yet of what it means for the buyer: the headline does. */}
            {stat.label && c.spec.headline && c.spec.headline !== stat.label ? <Text c={c} role="body" zone="headline" size={4.3} style={{ textAlign: params.align, color: soft(c.ground), lineHeight: 1.3, maxWidth: "24em", alignSelf: params.align === "center" ? "center" : undefined }}>{c.spec.headline}</Text> : null}
          </Fit>
          {/* A foot with neither a source nor a button is an empty rule: it is left out. */}
          <div style={{ flex: "0 0 auto", display: stat.source || c.spec.cta ? "flex" : "none", alignItems: "center", justifyContent: "space-between", gap: 4 * c.u, borderTop: `${Math.max(2, 0.18 * c.u)}px solid ${hairline(c.ground, 0.24)}`, paddingTop: 3 * c.u }}>
            {stat.source ? <div data-role="source" data-zone="stat.source" style={{ fontFamily: fontStack(c.spec.brand.text?.family), fontSize: Math.max(2.5 * c.u, c.px(24)), lineHeight: 1.3, color: soft(c.ground) }}>Source: {stat.source}</div> : <span />}
            <Cta c={c} />
          </div>
        </Area>
      </Sheet>
    );
  },

  quote(c) {
    const { extras: { quote }, media: { person }, headline, params } = c.spec;
    const size = headline.length > 170 ? 5.6 : headline.length > 110 ? 6.4 : headline.length > 60 ? 7.6 : 9;
    const face = 11 * c.u;
    return (
      <Sheet c={c}>
        <Area c={c} gap={4 * c.u}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flex: "0 0 auto" }}>
            <svg aria-hidden="true" width={10 * c.u} height={7.6 * c.u} viewBox="0 0 40 30" style={{ display: "block" }}><path d="M0 30V18.5C0 8 5.4 1.8 16 0v6.4C10.8 7.6 8.6 10.4 8.4 15H16v15H0Zm23.6 0V18.5C23.6 8 29 1.8 39.6 0v6.4c-5.2 1.2-7.4 4-7.6 8.6h7.6v15h-16Z" fill={c.ground.accent} /></svg>
            {quote ? <Logo c={c} align="right" size={4.6} /> : null}
          </div>
          <Fit anchor={params.anchor} gap={0}><Headline c={c} role="quote" size={size} weight={Math.min(c.spec.brand.display?.weight ?? 500, 550)} style={{ lineHeight: 1.16, textAlign: "left", textTransform: undefined, textWrap: "pretty" }} /></Fit>
          <div style={{ display: "flex", alignItems: "center", gap: 2.6 * c.u, flex: "0 0 auto" }}>
            {person ? <img data-what="portrait" src={person} alt="" style={{ width: face, height: face, borderRadius: "50%", objectFit: "cover", flex: "0 0 auto" }} /> : null}
            {quote ? (
              <div style={{ minWidth: 0, fontFamily: fontStack(c.spec.brand.text?.family) }}>
                <div data-role="attribution" data-zone={quote.name ? "quote.name" : "quote.company"} style={{ fontSize: Math.max(3.7 * c.u, c.px(30)), lineHeight: 1.3, fontWeight: 600 }}>{quote.name || quote.company}</div>
                {quote.name && (quote.role || quote.company) ? <div data-role="attribution" data-zone={quote.role ? "quote.role" : "quote.company"} style={{ fontSize: Math.max(3.1 * c.u, c.px(28)), lineHeight: 1.35, color: soft(c.ground) }}>{[quote.role, quote.company].filter(Boolean).join(", ")}</div> : null}
              </div>
            ) : <Logo c={c} />}
          </div>
        </Area>
      </Sheet>
    );
  },

  ui_crop(c) {
    const { media: { screen }, params } = c.spec;
    if (!screen) return DRAW.stack(c);
    if (c.wide) {
      const width = c.w * 0.56;
      const height = c.h - c.pad.top;
      return (
        <Sheet c={c}>
          <div style={{ position: "absolute", left: c.w * 0.47, top: c.pad.top * 1.3, width: params.frame === "phone" ? width - c.pad.right : undefined }}><Framed c={c} screen={screen} width={width} height={height} /></div>
          <Area c={c} gap={3 * c.u} style={{ right: "auto", width: c.w * 0.47 - c.pad.left - 4 * c.u }}>
            <Logo c={c} size={4.6} />
            <Fit anchor="middle" gap={2.6 * c.u}><Headline c={c} size={7} style={{ textAlign: "left" }} /><Body c={c} size={3.5} style={{ textAlign: "left" }} /></Fit>
            <Cta c={c} />
          </Area>
        </Sheet>
      );
    }
    const share = c.tall ? 0.5 : c.h > c.w ? 0.52 : 0.48;
    const top = c.h * (1 - share);
    const bleed = params.frame === "phone" || params.align === "center";
    return (
      <Sheet c={c}>
        <div style={{ position: "absolute", left: c.pad.left, top, width: bleed ? c.w - c.pad.left * 2 : undefined }}><Framed c={c} screen={screen} width={bleed ? c.w - c.pad.left * 2 : c.w} height={c.h * share + 4 * c.u} /></div>
        <Area c={c} gap={3 * c.u} style={{ bottom: "auto", height: top - c.pad.top - 4.6 * c.u }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor={c.tall ? "middle" : "top"} align={params.align} gap={2.2 * c.u}><Headline c={c} size={sized(c, 8.8, 7.8, 6.8)} /><Body c={c} size={3.6} /></Fit>
        </Area>
      </Sheet>
    );
  },

  before_after(c) {
    const { extras: { before, after } } = c.spec;
    if (!before || !after) return DRAW.headline(c);
    const full = panelOf(c.spec);
    const quiet: Ground = { ...c.ground, css: mix(c.ground.ink, c.ground.base, 0.06), base: mix(c.ground.ink, c.ground.base, 0.06) };
    const column = !c.beside;
    const most = Math.max(...[...before.lines, ...after.lines].map((item) => item.length));
    const point = most < 26 ? 5 : most < 40 ? 4.4 : 3.9;
    const panel = (side: typeof before, ground: Ground, kind: "yes" | "no") => (
      <div style={{ flex: "1 1 0", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: 2.4 * c.u, background: ground.css, color: ground.ink, borderRadius: Math.max(c.radius, 1.8 * c.u), padding: 3.6 * c.u, boxSizing: "border-box" }}>
        <div data-role="label" data-zone={`${kind === "no" ? "before" : "after"}.label`} style={{ flex: "0 0 auto", fontFamily: fontStack(c.spec.brand.text?.family), fontSize: Math.max(3 * c.u, c.px(28)), lineHeight: 1.3, fontWeight: 600, color: kind === "no" ? soft(ground, 0.66) : ground.ink }}>{side.label || (kind === "no" ? "Before" : `With ${c.spec.brand.name}`)}</div>
        <Fit anchor={column ? "middle" : "bottom"} gap={2 * c.u}>
          {side.lines.slice(0, 3).map((item, index) => (
            <div key={`${index}-${item}`} style={{ display: "flex", gap: 1.6 * c.u, alignItems: "flex-start", minWidth: 0 }}>
              <Mark c={c} kind={kind} color={kind === "yes" ? ground.ink : soft(ground, 0.6)} size={point * 1.16} />
              <Text c={c} role="point" zone={`${kind === "no" ? "before" : "after"}.lines.${index}`} size={point} weight={500} style={{ lineHeight: 1.18, color: kind === "no" ? soft(ground) : ground.ink, minWidth: 0 }}>{item}</Text>
            </div>
          ))}
        </Fit>
      </div>
    );
    return (
      <Sheet c={c}>
        <Area c={c} gap={3.4 * c.u}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor="middle" align={c.spec.params.align} gap={0} style={{ flex: "0 0 auto", height: `${c.tall ? 20 : 24}%` }}><Headline c={c} size={sized(c, 8.4, 7.4, 6.6)} /></Fit>
          <div style={{ flex: "1 1 0", minHeight: 0, display: "flex", flexDirection: column ? "column" : "row", gap: 1.8 * c.u }}>{panel(before, quiet, "no")}{panel(after, full, "yes")}</div>
        </Area>
      </Sheet>
    );
  },

  comparison(c) {
    const { extras: { table }, brand } = c.spec;
    if (!table) return DRAW.headline(c);
    const line = `${Math.max(2, 0.16 * c.u)}px solid ${hairline(c.ground)}`;
    const own = groundOf(c.spec, c.spec.params.ground === "full" ? "page" : "full");
    const cell: CSSProperties = { flex: "1 1 0", minWidth: 0, padding: `0 ${2 * c.u}px`, display: "flex", alignItems: "center", boxSizing: "border-box" };
    const say = (value: string, zone: string, ground: Ground, strong: boolean) => /^(yes|no)$/i.test(value)
      ? <span data-zone={zone}><Mark c={c} kind={/^yes$/i.test(value) ? "yes" : "no"} color={strong ? ground.ink : soft(ground, 0.6)} size={4.8} /></span>
      : <Text c={c} role="cell" zone={zone} size={size} weight={strong ? 600 : 400} style={{ lineHeight: 1.2, color: strong ? ground.ink : soft(ground), minWidth: 0 }}>{value}</Text>;
    const r = Math.max(c.radius, 1.8 * c.u);
    const rows = table.rows.slice(0, c.beside ? 4 : 5);
    const last = rows.length - 1;
    const size = rows.length > 3 ? 3.5 : 4;
    return (
      <Sheet c={c}>
        <Area c={c} gap={3.6 * c.u}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor="middle" align={c.spec.params.align} gap={0} style={{ flex: "0 0 auto", height: "22%" }}><Headline c={c} size={sized(c, 8.4, 7.4, 6.4)} /></Fit>
          <Fit anchor="top" gap={0} fill>
              {[{ label: "", us: table.us || brand.name, them: table.them }, ...rows].map((row, index) => (
                <div key={`${index}-${row.label}`} style={{ display: "flex", alignItems: "stretch", flex: "1 0 auto", borderBottom: index <= last ? line : "none" }}>
                  <div style={{ ...cell, flex: "1.25 1 0", paddingLeft: 0 }}>{row.label ? <Text c={c} role="cell" zone={`table.rows.${index - 1}.label`} size={size} weight={500} style={{ lineHeight: 1.2, minWidth: 0 }}>{row.label}</Text> : null}</div>
                  <div style={{ ...cell, background: own.base, color: own.ink, borderRadius: index === 0 ? `${r}px ${r}px 0 0` : index > last ? `0 0 ${r}px ${r}px` : 0, marginBottom: index <= last ? -Math.max(2, 0.16 * c.u) : 0, paddingTop: c.u, paddingBottom: c.u }}>{index ? say(row.us, `table.rows.${index - 1}.us`, own, true) : <Text c={c} role="cell" zone="table.us" size={size} weight={650} style={{ lineHeight: 1.2, minWidth: 0 }}>{row.us}</Text>}</div>
                  <div style={cell}>{index ? say(row.them, `table.rows.${index - 1}.them`, c.ground, false) : <Text c={c} role="cell" zone="table.them" size={size * 0.94} style={{ lineHeight: 1.2, color: soft(c.ground), minWidth: 0 }}>{row.them}</Text>}</div>
                </div>
              ))}
          </Fit>
        </Area>
      </Sheet>
    );
  },

  checklist(c) {
    const items = c.spec.extras.items ?? c.spec.extras.details?.map((item) => item.title);
    if (!items?.length) return DRAW.headline(c);
    const shown = items.slice(0, c.beside ? 4 : 5);
    const point = shown.length <= 3 && !c.wide ? 5 : 4.2;
    const list = (
      <Fit anchor={c.wide ? "middle" : "bottom"} gap={0}>
        {shown.map((item, index) => (
          <div key={`${index}-${item}`} style={{ display: "flex", alignItems: "center", gap: 2.6 * c.u, padding: `${(c.tall ? 3 : 2.1) * c.u}px 0`, borderTop: index || !c.wide ? `${Math.max(2, 0.16 * c.u)}px solid ${hairline(c.ground)}` : "none" }}>
            <span style={{ width: 6 * c.u, height: 6 * c.u, borderRadius: "50%", background: c.ground.accent, display: "grid", placeItems: "center", flex: "0 0 auto" }}><Mark c={c} kind="yes" color={c.ground.onAccent} size={3.6} /></span>
            <Text c={c} role="point" zone={c.spec.extras.items ? `items.${index}` : `details.${index}.title`} size={point} weight={500} style={{ lineHeight: 1.2, minWidth: 0 }}>{item}</Text>
          </div>
        ))}
      </Fit>
    );
    if (c.wide) {
      return (
        <Sheet c={c}>
          <Area c={c} row gap={6 * c.u}>
            <div style={{ flex: "0 0 45%", minWidth: 0, display: "flex", flexDirection: "column", gap: 3 * c.u }}><Logo c={c} /><Fit anchor="middle" gap={0}><Headline c={c} size={sized(c, 8.6, 7.6, 6.4)} style={{ textAlign: "left" }} /></Fit><Cta c={c} /></div>
            {list}
          </Area>
        </Sheet>
      );
    }
    return (
      <Sheet c={c}>
        <Area c={c} gap={3 * c.u}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor="middle" gap={0} style={{ flex: "0 0 auto", height: c.tall ? "26%" : "28%" }}><Headline c={c} size={sized(c, 9, 8, 7)} style={{ textAlign: "left" }} /></Fit>
          {list}
        </Area>
      </Sheet>
    );
  },

  grid(c) {
    const details = c.spec.extras.details ?? c.spec.extras.items?.map((title) => ({ title, detail: "" }));
    if (!details || details.length < 2) return DRAW.headline(c);
    const shown = details.slice(0, details.length < 4 ? 2 : 4);
    const full = panelOf(c.spec);
    const tone = mix(c.ground.ink, c.ground.base, 0.06);
    const quiet: Ground = { ...c.ground, css: tone, base: tone };
    return (
      <Sheet c={c}>
        <Area c={c} gap={3.2 * c.u}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor="middle" align={c.spec.params.align} gap={0} style={{ flex: "0 0 auto", height: "21%" }}><Headline c={c} size={sized(c, 8.4, 7.2, 6.4)} /></Fit>
          <div style={{ flex: "1 1 0", minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gridAutoRows: "1fr", gap: 1.6 * c.u }}>
            {shown.map((item, index) => {
              const ground = index === 0 ? full : quiet;
              return (
                <div key={`${index}-${item.title}`} style={{ minWidth: 0, minHeight: 0, display: "flex", background: ground.css, color: ground.ink, borderRadius: Math.max(c.radius, 1.8 * c.u), padding: 3.2 * c.u, boxSizing: "border-box" }}>
                  <Fit anchor="bottom" gap={0.8 * c.u}>
                    <Text c={c} role="point" zone={c.spec.extras.details ? `details.${index}.title` : `items.${index}`} size={item.title.length < 16 ? 5 : 4.4} weight={600} style={{ lineHeight: 1.16, letterSpacing: "-0.015em" }}>{item.title}</Text>
                    {item.detail ? <Text c={c} role="body" zone={`details.${index}.detail`} size={3.1} style={{ color: index === 0 ? soft(ground, 0.86) : soft(ground), lineHeight: 1.32 }}>{item.detail}</Text> : null}
                  </Fit>
                </div>
              );
            })}
          </div>
        </Area>
      </Sheet>
    );
  },

  announcement(c) {
    const { extras: { eyebrow, event }, params } = c.spec;
    const facts = (["when", "where"] as const).flatMap((key) => (event?.[key] ? { key, text: event[key] } : []));
    return (
      <Sheet c={c}>
        <Area c={c} gap={4 * c.u}>
          <Logo c={c} align={params.align} />
          <Fit anchor={params.anchor} align={params.align} gap={3.4 * c.u}>
            {eyebrow ? <div style={{ alignSelf: params.align === "center" ? "center" : "flex-start", border: `${Math.max(2, 0.2 * c.u)}px solid ${hairline(c.ground, 0.4)}`, borderRadius: 999, padding: `${1.1 * c.u}px ${2.4 * c.u}px` }}><Text c={c} role="eyebrow" zone="eyebrow" size={3.1} weight={550} style={{ lineHeight: 1.2 }}>{eyebrow}</Text></div> : null}
            <Headline c={c} size={sized(c, 12, 9.8, 8.4)} weight={heavy(c, 500)} />
            <Body c={c} size={3.9} color={soft(c.ground, 0.84)} />
          </Fit>
          <div style={{ flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: params.align === "center" && !facts.length ? "center" : "space-between", gap: 4 * c.u, ...(facts.length ? { borderTop: `${Math.max(2, 0.18 * c.u)}px solid ${hairline(c.ground, 0.28)}`, paddingTop: 3 * c.u } : {}) }}>
            {facts.length ? <div style={{ fontFamily: fontStack(c.spec.brand.text?.family), fontSize: Math.max(3.5 * c.u, c.px(28)), lineHeight: 1.35, minWidth: 0, textWrap: "balance" }}>{facts.map((fact, index) => <div key={fact.key} data-role="fact" data-zone={`event.${fact.key}`} style={index ? { color: soft(c.ground, 0.84) } : { fontWeight: 600 }}>{fact.text}</div>)}</div> : null}
            <Cta c={c} />
          </div>
        </Area>
      </Sheet>
    );
  },

  cover(c) {
    const { extras: { eyebrow, event }, params } = c.spec;
    const page = groundOf(c.spec, params.ground === "full" ? "page" : params.ground);
    const inner: Ctx = { ...c, ground: page };
    const cover = panelOf({ ...c.spec, params: { ...params, ground: "page" } });
    const height = c.wide ? c.h * 0.78 : c.beside ? c.h * 0.66 : c.h * (c.tall ? 0.42 : 0.54);
    const width = height * 0.76;
    const sheet = (turn: number, shift: number, css: string): CSSProperties => ({ position: "absolute", inset: 0, transform: `translate(${shift * c.u}px, ${shift * 0.5 * c.u}px) rotate(${turn}deg)`, background: css, borderRadius: 1.2 * c.u, border: `2px solid ${hairline(page, 0.12)}`, boxSizing: "border-box" });
    const document = (
      <div style={{ position: "relative", width, height, flex: "0 0 auto", alignSelf: c.beside ? "center" : "flex-end" }}>
        <div style={sheet(5, 3, "#ffffff")} />
        <div style={sheet(2.4, 1.4, "#ffffff")} />
        <div style={{ position: "absolute", inset: 0, background: cover.css, color: cover.ink, borderRadius: 1.2 * c.u, boxShadow: shadow(c), padding: 4 * c.u, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 2 * c.u }}>
          <Logo c={c} ground={cover} size={3.8} />
          <Fit anchor="bottom" gap={1.6 * c.u}>
            {eyebrow ? <Text c={c} role="eyebrow" zone="eyebrow" size={2.8} weight={500} style={{ color: soft(cover, 0.84), lineHeight: 1.2 }}>{eyebrow}</Text> : null}
            <Text c={c} role="cover" zone={event?.title ? "event.title" : "headline"} font="display" size={6} min={34} style={{ lineHeight: 1.06 }}>{event?.title || c.spec.headline}</Text>
          </Fit>
        </div>
      </div>
    );
    const facts = [event?.when, event?.where].filter(Boolean).join(", ");
    const words = (
      <div style={{ flex: "1 1 0", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: 3 * c.u }}>
        {c.beside ? <Logo c={inner} ground={page} size={4.6} /> : null}
        <Fit anchor={c.beside ? "middle" : "top"} gap={2 * c.u}>
          <Headline c={inner} size={c.beside ? sized(c, 7.4, 6.6, 5.8) : sized(c, 8.6, 7.6, 6.6)} style={{ textAlign: "left" }} />
          {facts ? <Text c={inner} role="fact" zone={event?.when ? "event.when" : "event.where"} size={3.5} style={{ color: soft(page) }}>{facts}</Text> : null}
        </Fit>
        <Cta c={inner} />
      </div>
    );
    return <Sheet c={inner} ground={page}><Area c={c} row={c.beside} gap={5 * c.u}>{words}{document}</Area></Sheet>;
  },

  chat(c) {
    const { extras: { messages }, brand } = c.spec;
    if (!messages) return DRAW.headline(c);
    const quiet = mix(c.ground.ink, c.ground.base, 0.08);
    const r = 3.2 * c.u;
    return (
      <Sheet c={c}>
        <Area c={c} gap={3.4 * c.u}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor="middle" gap={0} style={{ flex: "0 0 auto", height: "26%" }}><Headline c={c} size={7.6} style={{ textAlign: "left" }} /></Fit>
          <Fit anchor="bottom" gap={1.6 * c.u}>
            {messages.slice(0, c.h > c.w ? 4 : 3).map((message, index, all) => {
              const own = message.from === "us";
              const named = !index || all[index - 1].from !== message.from;
              return (
                <div key={`${index}-${message.text}`} style={{ alignSelf: own ? "flex-end" : "flex-start", maxWidth: "80%", minWidth: 0 }}>
                  {named ? <div data-role="name" data-zone={`messages.${index}.name`} style={{ fontFamily: fontStack(brand.text?.family), fontSize: Math.max(2.5 * c.u, c.px(24)), lineHeight: 1.3, color: soft(c.ground), marginBottom: 0.8 * c.u, textAlign: own ? "right" : "left" }}>{message.name || (own ? brand.name : "Customer")}</div> : null}
                  <div style={{ background: own ? c.ground.accent : quiet, color: own ? c.ground.onAccent : c.ground.ink, borderRadius: own ? `${r}px ${r}px ${0.8 * c.u}px ${r}px` : `${r}px ${r}px ${r}px ${0.8 * c.u}px`, padding: `${2 * c.u}px ${3 * c.u}px` }}>
                    <Text c={c} role="message" zone={`messages.${index}.text`} size={3.7} style={{ lineHeight: 1.32 }}>{message.text}</Text>
                  </div>
                </div>
              );
            })}
          </Fit>
        </Area>
      </Sheet>
    );
  },

  post(c) {
    const { extras: { post }, headline, body, brand } = c.spec;
    const page = groundOf(c.spec, "page");
    const light = isLight(page.base);
    const card: Ground = light ? { ...page, css: "#ffffff", base: "#ffffff", ink: contrast(page.ink, "#ffffff") >= 7 ? page.ink : INK } : { ...page, css: mix("#ffffff", page.base, 0.07), base: mix("#ffffff", page.base, 0.07) };
    const desk = light ? mix(card.ink, "#ffffff", 0.07) : page.base;
    const face = 9 * c.u;
    const icon = brand.logo?.icon ?? null;
    const name = post?.name || brand.name;
    const inner: Ctx = { ...c, ground: card };
    return (
      <Sheet c={c} ground={{ ...page, css: desk, base: desk }}>
        <Area c={c} style={{ justifyContent: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 * c.u, minHeight: 0, maxHeight: "100%", background: card.css, color: card.ink, border: `2px solid ${hairline(card, 0.12)}`, borderRadius: 2.4 * c.u, padding: 4.6 * c.u, boxSizing: "border-box", boxShadow: `0 ${c.u}px ${4 * c.u}px rgba(10,12,20,0.06)` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 2.2 * c.u, flex: "0 0 auto" }}>
              {icon ? <img data-logo="" data-what="logo" src={icon} alt="" style={{ width: face, height: face, borderRadius: "50%", objectFit: "contain", border: `2px solid ${hairline(card, 0.1)}`, boxSizing: "border-box", background: "#ffffff", padding: 0.8 * c.u }} /> : <span data-logo="" style={{ width: face, height: face, borderRadius: "50%", background: card.accent, color: readable(card.accent), display: "grid", placeItems: "center", fontFamily: fontStack(brand.text?.family), fontSize: 4 * c.u, fontWeight: 600 }}>{name.slice(0, 1).toUpperCase()}</span>}
              <div style={{ fontFamily: fontStack(brand.text?.family), minWidth: 0 }}>
                <div data-role="name" data-zone="post.name" style={{ fontSize: Math.max(3.6 * c.u, c.px(30)), lineHeight: 1.25, fontWeight: 600 }}>{name}</div>
                {post?.role || brand.site ? <div data-role="attribution" data-zone="post.role" style={{ fontSize: Math.max(2.8 * c.u, c.px(26)), lineHeight: 1.3, color: soft(card) }}>{post?.role || brand.site}</div> : null}
              </div>
            </div>
            <Fit anchor="top" gap={2.6 * c.u} style={{ flex: "0 1 auto" }}>
              <Text c={inner} role="headline" zone="headline" size={(headline.length + body.length < 180 ? 7 : 5.8) * (c.tall ? 1.3 : 1)} weight={550} style={{ lineHeight: 1.2, letterSpacing: "-0.018em" }}>{headline}</Text>
              {body ? <Text c={inner} role="body" zone="body" size={(headline.length + body.length < 180 ? 4.6 : 4) * (c.tall ? 1.3 : 1)} style={{ lineHeight: 1.42 }}>{body}</Text> : null}
            </Fit>
          </div>
        </Area>
      </Sheet>
    );
  },

  lockup(c) {
    const { media: { partner }, params } = c.spec;
    if (!partner) return DRAW.headline(c);
    const plate: CSSProperties = { flex: "1 1 0", minWidth: 0, height: (c.tall ? 30 : 25) * c.u, display: "grid", placeItems: "center", background: "#ffffff", color: INK, borderRadius: Math.max(c.radius, 1.8 * c.u), border: `2px solid ${hairline(c.ground, 0.1)}`, boxSizing: "border-box" };
    const white: Ground = { css: "#ffffff", base: "#ffffff", ink: INK, accent: INK, onAccent: "#ffffff" };
    return (
      <Sheet c={c}>
        <Area c={c} gap={5 * c.u} style={{ justifyContent: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 2 * c.u, flex: "0 0 auto" }}>
            <div style={plate}><div style={{ display: "flex", justifyContent: "center", width: "74%" }}><Logo c={c} ground={white} align="center" size={6.4} /></div></div>
            <Mark c={c} kind="no" color={soft(c.ground, 0.6)} size={5.4} />
            <div style={plate}><img data-what="partner logo" src={partner} alt="" style={{ width: "64%", height: 9 * c.u, objectFit: "contain" }} /></div>
          </div>
          <Fit anchor="middle" align={params.align} gap={0} style={{ flex: "0 1 auto", height: "34%" }}><Headline c={c} size={sized(c, 9.4, 8.4, 7.2)} /></Fit>
          <Cta c={c} align={params.align} />
        </Area>
      </Sheet>
    );
  },

  logo_wall(c) {
    const { media: { customers }, params } = c.spec;
    if (!customers || customers.length < 3) return DRAW.headline(c);
    const columns = c.tall || customers.length === 4 ? 2 : 3;
    const shown = customers.slice(0, columns * Math.min(c.tall ? 4 : 3, Math.floor(customers.length / columns)));
    return (
      <Sheet c={c}>
        <Area c={c} gap={4 * c.u}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "0 0 auto" }}><Logo c={c} /><Cta c={c} /></div>
          <Fit anchor="middle" align={params.align} gap={0} style={{ flex: "0 0 auto", height: "34%" }}><Headline c={c} size={8} /></Fit>
          <div style={{ flex: "1 1 0", minHeight: 0, display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, gridAutoRows: "1fr", gap: 1.6 * c.u }}>
            {shown.map((src) => <div key={src} style={{ minWidth: 0, minHeight: 0, display: "grid", placeItems: "center", background: "#ffffff", borderRadius: Math.max(c.radius, 1.6 * c.u), border: `2px solid ${hairline(c.ground, 0.1)}`, boxSizing: "border-box" }}><img data-what="customer logo" src={src} alt="" style={{ width: "62%", height: "42%", objectFit: "contain" }} /></div>)}
          </div>
        </Area>
      </Sheet>
    );
  },
};

export function Ad({ spec, width, height }: { spec: AdSpec; width: number; height: number }) {
  const ratio = width / height;
  const tall = isTall(width, height);
  const { u, pad } = canvasOf(width, height);
  const button = spec.brand.button;
  const c: Ctx = {
    spec, w: width, h: height, u, tall,
    px: (at1080) => (at1080 * width) / 1080,
    wide: ratio >= 1.12,
    beside: ratio >= 0.95,
    pad,
    ground: groundOf(spec),
    radius: button.shape === "square" ? 0 : (button.shape === "pill" ? 2.4 : Math.min(button.radiusPx, 16) * 0.2) * u,
  };
  // An ad that follows a read ad is drawn in that ad's places, in the sizes that are close to its shape. Any other is drawn as its family.
  let placed: ReactNode | null = null;
  try {
    placed = spec.layout && near(spec.layout, width, height) ? zoned(c, spec.layout) : null;
  } catch {
    // A reading no check foresaw must not cost the ad: its family can always draw it.
    placed = null;
  }
  return <div data-ad="" data-drawn={placed ? "zones" : "family"} style={{ position: "relative", width, height, overflow: "hidden", textAlign: "left", fontFeatureSettings: "normal", WebkitFontSmoothing: "antialiased", boxSizing: "content-box" }}>{placed ?? DRAW[spec.family](c)}</div>;
}

/** The colour of a text by the part it plays in the followed ad, where the brand's colours let it be read. */
function inkOf(tone: Tone, ground: Ground, large: boolean): string {
  if (ground.photo) return ground.ink;
  if (tone === "muted") return soft(ground, 0.8);
  if (tone === "accent") return contrast(ground.accent, ground.base) >= (large ? 3 : 4.5) ? ground.accent : ground.ink;
  return ground.ink;
}

/**
 * The ad in the places of the ad it follows: every text, the logo, the button and the picture stand where that ad has
 * them, in this brand's colours and type. Null when the places cannot hold this ad.
 */
function zoned(c: Ctx, layout: ZoneLayout): ReactNode | null {
  const { spec } = c;
  const { extras, media, family } = spec;
  const stat = family === "stat" ? extras.stat : undefined;
  if (family === "stat" && !stat) return null;
  const event = family === "announcement" ? extras.event : undefined;
  const quote = family === "quote" ? extras.quote : undefined;
  const note = family === "photo_card" ? extras.note : undefined;
  const content = contentOf({ family, headline: spec.headline, body: spec.body, cta: spec.cta, extras, media, picture: Boolean(spec.image) || spec.icons.length > 0 });
  if (!stat && !content.headline) return null;
  const plan = arrange(layout, content, { w: c.w, h: c.h, u: c.u, pad: c.pad });
  if (!plan) return null;

  const at = (box: Px): CSSProperties => ({ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h });
  const round = Math.max(c.radius, 1.6 * c.u);
  const groundAt = (under: Under): Ground => (under === "photo" ? PHOTO : under === "accent" ? panelOf(spec) : c.ground);
  const dark = (share: number) => `rgba(8,9,14,${share})`;
  const family0 = fontStack(spec.brand.text?.family);

  const draw = (part: Part, group: Group, ground: Ground): ReactNode => {
    const size = part.size / c.u;
    const set: CSSProperties = { textAlign: group.align };
    switch (part.kind) {
      case "eyebrow":
        return <Text c={c} role="eyebrow" zone="eyebrow" size={size} weight={600} style={{ ...set, lineHeight: 1.2, letterSpacing: part.upper ? "0.06em" : undefined, textTransform: part.upper ? "uppercase" : undefined, color: inkOf(part.tone, ground, false) }}>{extras.eyebrow}</Text>;
      case "headline":
        if (family === "quote") return <Text c={c} role="quote" zone="headline" font="display" size={size} weight={Math.min(spec.brand.display?.weight ?? 500, 550)} style={{ ...set, lineHeight: 1.16, textWrap: "pretty" }}>{spec.headline}</Text>;
        return <Text c={c} role="headline" zone="headline" font="display" size={size} weight={part.heavy || ground.photo || family === "poster" ? heavy(c) : undefined} style={{ ...set, textTransform: part.upper || spec.params.upper ? "uppercase" : undefined, color: inkOf(part.tone === "accent" ? "accent" : "fg", ground, true), ...(family === "poster" ? { lineHeight: 0.96, letterSpacing: "-0.035em" } : {}) }}>{spec.headline}</Text>;
      case "minor":
        return <Text c={c} role="body" zone="headline" size={size} style={{ ...set, color: soft(ground), lineHeight: 1.3 }}>{spec.headline}</Text>;
      case "body":
        return <Text c={c} role="body" zone="body" size={size} style={{ ...set, color: soft(ground) }}>{spec.body}</Text>;
      case "stat": {
        const figure = stat?.figure ?? "";
        return <Text c={c} role="stat" zone="stat.figure" font="display" size={Math.min(part.size, part.width / (Math.max(2, figure.length) * 0.6)) / c.u} min={120} weight={heavy(c, 650)} style={{ ...set, lineHeight: 0.9, letterSpacing: "-0.05em", whiteSpace: "nowrap", color: ground.photo ? ground.ink : ground.accent, marginLeft: group.align === "left" ? "-0.04em" : undefined }}>{figure}</Text>;
      }
      case "label":
        return <Text c={c} role="headline" zone="stat.label" font="display" size={size} style={{ ...set, lineHeight: 1.12 }}>{stat?.label || spec.headline}</Text>;
      case "source":
        return <div data-role="source" data-zone="stat.source" style={{ ...set, fontFamily: family0, fontSize: Math.max(part.size, c.px(24)), lineHeight: 1.3, color: soft(ground) }}>Source: {stat?.source}</div>;
      case "attribution":
        if (!quote) return null;
        return (
          <div style={{ ...set, minWidth: 0, fontFamily: family0 }}>
            <div data-role="attribution" data-zone={quote.name ? "quote.name" : "quote.company"} style={{ fontSize: Math.max(part.size * 1.1, c.px(30)), lineHeight: 1.3, fontWeight: 600 }}>{quote.name || quote.company}</div>
            {quote.name && (quote.role || quote.company) ? <div data-role="attribution" data-zone={quote.role ? "quote.role" : "quote.company"} style={{ fontSize: Math.max(part.size * 0.92, c.px(28)), lineHeight: 1.35, color: soft(ground) }}>{[quote.role, quote.company].filter(Boolean).join(", ")}</div> : null}
          </div>
        );
      case "event":
        return (
          <div style={{ ...set, fontFamily: family0, fontSize: Math.max(part.size, c.px(28)), lineHeight: 1.35, minWidth: 0 }}>
            {(["when", "where"] as const).flatMap((key, index) => (event?.[key] ? <div key={key} data-role="fact" data-zone={`event.${key}`} style={index ? { color: soft(ground, 0.84) } : { fontWeight: 600 }}>{event[key]}</div> : []))}
          </div>
        );
      case "note":
        return <NoteCard c={c} />;
      case "cta":
        return <Cta c={c} ground={ground} align={group.align} />;
    }
  };

  /** A row as wide as the room beside a mark, so that the mark keeps its own size and stands at its edge. */
  const row = (box: Px, align: "left" | "center" | "right"): CSSProperties => {
    const base: CSSProperties = { position: "absolute", top: box.y + box.h / 2, transform: "translateY(-50%)", display: "flex", flexDirection: "column" };
    if (align === "left") return { ...base, left: box.x, right: c.pad.right };
    if (align === "right") return { ...base, left: c.pad.left, right: c.w - (box.x + box.w) };
    const middle = box.x + box.w / 2;
    const half = Math.min(middle - c.pad.left, c.w - c.pad.right - middle);
    return { ...base, left: middle - half, width: half * 2 };
  };

  return (
    <Sheet c={c}>
      {plan.panels.map((panel, index) => <div key={`panel${index}`} aria-hidden="true" style={{ ...at(panel.box), background: panel.tone === "accent" ? panelOf(spec).css : mix(c.ground.ink, c.ground.base, 0.06) }} />)}
      {plan.shots.map((shot, index) => {
        if (shot.kind === "screen") return media.screen ? <div key={`shot${index}`} style={{ position: "absolute", left: shot.box.x, top: shot.box.y }}><Framed c={c} screen={media.screen} width={shot.box.w} height={shot.box.h} /></div> : null;
        if (shot.kind === "person") {
          const side = Math.min(shot.box.w, shot.box.h);
          return media.person ? <img key={`shot${index}`} data-what="portrait" src={media.person} alt="" style={{ position: "absolute", left: shot.box.x + (shot.box.w - side) / 2, top: shot.box.y + (shot.box.h - side) / 2, width: side, height: side, borderRadius: "50%", objectFit: "cover" }} /> : null;
        }
        // A chart is drawn by Picture too: the ad's extras say so, wherever the picture stands.
        return <Picture key={`shot${index}`} c={c} style={{ ...at(shot.box), borderRadius: shot.bleed ? 0 : round }} />;
      })}
      {plan.scrims.map((scrim, index) => {
        const strong = Math.min(86, scrim.reach * 100 + 12);
        const paint = scrim.side === "all" ? `linear-gradient(${dark(0.56)}, ${dark(0.56)})` : `linear-gradient(${scrim.side === "top" ? 180 : 0}deg, ${dark(0.84)} 0%, ${dark(0.6)} ${strong}%, ${dark(0)} ${Math.min(100, strong + 32)}%)`;
        return <div key={`scrim${index}`} aria-hidden="true" style={{ ...at(scrim.box), background: paint }} />;
      })}
      {plan.groups.map((group, index) => {
        const ground = groundAt(group.under);
        const items = group.align === "center" ? "center" : group.align === "right" ? "flex-end" : "flex-start";
        return (
          <div key={`group${index}`} data-fit-box="" style={{ ...at(group.room), display: "flex", flexDirection: "column", justifyContent: group.anchor === "bottom" ? "flex-end" : group.anchor === "middle" ? "center" : "flex-start", color: ground.ink, minWidth: 0 }}>
            <div data-fit-inner="" style={{ display: "flex", flexDirection: "column", alignItems: items, minWidth: 0 }}>
              {group.parts.map((part, order) => <div key={`${part.kind}${order}`} style={{ marginTop: order ? part.gap : 0, maxWidth: part.width, minWidth: 0, display: "flex", flexDirection: "column", alignItems: items }}>{draw(part, group, ground)}</div>)}
            </div>
          </div>
        );
      })}
      {plan.marks.map((mark, index) => {
        const ground = groundAt(mark.under);
        if (mark.kind === "logo") return <div key={`mark${index}`} style={row(mark.box, mark.align)}><Logo c={c} ground={ground} align={mark.align} size={Math.min(6.4, Math.max(3.8, mark.box.h / (1.25 * c.u)))} /></div>;
        if (mark.kind === "cta") return <div key={`mark${index}`} style={row(mark.box, mark.align)}><Cta c={c} ground={ground} align={mark.align} /></div>;
        // A card keeps the edge it stands nearest to: its foot in the lower half of the ad, its head in the upper.
        const wide = Math.max(mark.box.w, 46 * c.u);
        const low = mark.box.y + mark.box.h / 2 > c.h / 2;
        return <div key={`mark${index}`} style={{ position: "absolute", left: Math.max(c.pad.left, Math.min(mark.box.x, c.w - c.pad.right - wide)), ...(low ? { bottom: c.h - (mark.box.y + mark.box.h) } : { top: mark.box.y }), maxWidth: wide, display: "flex", flexDirection: "column" }}><NoteCard c={c} /></div>;
      })}
    </Sheet>
  );
}
