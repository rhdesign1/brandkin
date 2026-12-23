"use client";

import type { CSSProperties } from "react";
import { fontStack } from "@/lib/brand-fonts";
import { iconPicture } from "@/lib/generate/ad-icon-art";
import type { AdIcon } from "@/lib/generate/ad-icons";
import { adLogo } from "@/lib/generate/ad-logo";
import { contrast, luminance } from "@/lib/generate/kit-shape";
import type { AdLayout } from "@/lib/generate/layouts";
import { safeGradient } from "@/lib/generate/paint";
import { safeTracking } from "@/lib/generate/templates";
import type { AdColors, KitButton, KitFont, KitLogo } from "@/lib/generate/types";

/*
 * The face of one generated ad, laid out by its layout. Sizes are in container units (cqmin), so the same ad reads the same
 * in a 260 px grid card and in the large preview. The parent sets `container-type: size`.
 */

export type AdFaceProps = {
  layout: AdLayout;
  headline: string;
  body: string;
  cta: string;
  colors: AdColors;
  /** The brand's logo. Without one the ad prints the brand's name. */
  logo: KitLogo | null;
  image: string | null;
  /** The channels or tools the ad names, drawn where the picture would be. */
  icons?: AdIcon[];
  brand: string;
  display: KitFont | null;
  text: KitFont | null;
  button: KitButton;
  /** Width over height of the ad. */
  ratio: number;
  /** "Name, Role, Company" under a customer's quote. The logo then moves to the top; without a name it signs the quote. */
  quoteBy?: string;
  /** Show the copy and the button; false while the card is still building. */
  showCopy?: boolean;
};

function readableOn(bg: string): string {
  return luminance(bg) > 0.55 ? "#111216" : "#ffffff";
}

/** A leading figure ("62%", "3x", "1,200+") split from the words after it. */
function splitFigure(headline: string): { figure: string; rest: string } | null {
  const match = headline.match(/^\s*([$€£]?\d[\d.,]*\s?(?:%|x|×|\+|k|K|m|M|h|min|s)?\+?)\s*(.*)$/);
  return match ? { figure: match[1].trim(), rest: match[2].trim() } : null;
}

function Face(props: AdFaceProps) {
  const { layout, headline, body, cta, colors, logo, image, brand, display, text, button, ratio } = props;
  const showCopy = props.showCopy ?? true;
  const headFont: CSSProperties = { fontFamily: fontStack(display?.family), letterSpacing: safeTracking(display) };
  const bodyFont: CSSProperties = { fontFamily: fontStack(text?.family) };
  const weight = display?.weight ?? 600;
  const gradient = safeGradient(colors.ground);
  // The brand's full color: its gradient where its site paints with gradients, else one solid color.
  const full = gradient
    ? { css: `${gradient}, ${colors.groundBase ?? colors.accent}`, base: colors.groundBase ?? colors.accent, ink: colors.groundText ?? readableOn(colors.groundBase ?? colors.accent) }
    : { css: colors.accent, base: colors.accent, ink: readableOn(colors.accent) };
  const lightInk = (ink: string) => luminance(ink) > 0.55;

  const icons = props.icons ?? [];
  /** The icons fill their box. Everything in the markup is ours; the one color in it is a checked hex. */
  function Icons({ className, style }: { className: string; style?: CSSProperties }) {
    const { background, markup } = iconPicture(icons, colors);
    return <div aria-hidden className={className} style={{ ...style, containerType: "size", background }} dangerouslySetInnerHTML={{ __html: markup }} />;
  }

  function Cta({ bg, fg, on = colors.bg }: { bg?: string; fg?: string; on?: string }) {
    if (!showCopy || !cta) return null;
    let fill = bg ?? (button.treatment === "fill" ? (button.fill || colors.accent) : "transparent");
    // A button the colour of the card it sits on disappears: it takes the card's text colour instead.
    if (fill !== "transparent" && button.treatment !== "outline" && contrast(fill, on) < 1.6) fill = readableOn(on);
    const label = fg && fill === bg ? fg : (button.text && fill === (button.fill || colors.accent) ? button.text : readableOn(fill === "transparent" ? on : fill));
    return (
      <span
        className="inline-flex w-fit items-center whitespace-nowrap"
        style={{
          ...bodyFont,
          fontSize: "calc(3.4 * var(--ad-u))",
          padding: "calc(1.6 * var(--ad-u)) calc(3.2 * var(--ad-u))",
          background: fill,
          color: label,
          borderRadius: button.shape === "pill" ? 999 : `calc(${Math.min(button.radiusPx, 12) / 3} * var(--ad-u))`,
          border: button.treatment === "outline" ? `1px solid ${button.border || label}` : undefined,
          textTransform: button.casing === "upper" ? "uppercase" : undefined,
        }}
      >
        {cta}{button.hasIcon ? " →" : ""}
      </span>
    );
  }

  function Logo({ onDark = lightInk(colors.fg), size = 5.2, right }: { onDark?: boolean; size?: number; right?: boolean }) {
    const mark = adLogo(logo, onDark);
    // One box for every logo: a long wordmark fills its width, a compact mark its height, so both read as the same size.
    if (mark?.chip) return <img src={mark.src} alt={brand} className="shrink-0 self-start object-contain" style={{ height: `calc(${size * 1.5} * var(--ad-u))`, maxWidth: "42%", background: "#ffffff", padding: "calc(1.2 * var(--ad-u)) calc(1.8 * var(--ad-u))", borderRadius: "calc(1.4 * var(--ad-u))" }} />;
    if (mark) return <img src={mark.src} alt={brand} className={`shrink-0 object-contain ${right ? "object-right" : "object-left"}`} style={{ height: `calc(${size * 1.35} * var(--ad-u))`, width: `calc(${size * 5} * var(--ad-u))` }} />;
    return <span style={{ ...bodyFont, fontSize: "calc(3.6 * var(--ad-u))", fontWeight: 600 }}>{brand}</span>;
  }

  if (layout === "photo") {
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: image ? "#111" : full.css }}>
        {image ? <img src={image} alt="" className="absolute inset-0 size-full object-cover" /> : null}
        {image ? <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.72) 100%)" }} /> : null}
        <div className="relative flex h-full flex-col" style={{ padding: "calc(6 * var(--ad-u))", color: image ? "#ffffff" : full.ink }}>
          <Logo onDark={image ? true : lightInk(full.ink)} />
          {showCopy ? (
            <div className="mt-auto flex flex-col" style={{ gap: "calc(3.4 * var(--ad-u))" }}>
              <span style={{ ...headFont, fontWeight: Math.max(weight, 600), fontSize: "calc(9.4 * var(--ad-u))", lineHeight: 1 }}>{headline}</span>
              {image ? <Cta bg="#ffffff" fg="#111216" on="#111216" /> : <Cta bg={full.ink} fg={readableOn(full.ink)} on={full.base} />}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (layout === "split") {
    const wide = ratio >= 1.05;
    return (
      <div className={`absolute inset-0 flex ${wide ? "flex-row" : "flex-col"}`} style={{ background: colors.bg, color: colors.fg }}>
        <div className="relative min-h-0 min-w-0 shrink-0 overflow-hidden" style={wide ? { width: "50%" } : { height: "52%" }}>
          {icons.length ? <Icons className="absolute inset-0" /> : image
            ? <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
            : <div className="absolute inset-0" style={{ background: full.css }} />}
        </div>
        <div className="flex min-h-0 flex-1 flex-col" style={{ padding: "calc(5.5 * var(--ad-u))", gap: "calc(2.8 * var(--ad-u))" }}>
          <Logo size={4.4} />
          {showCopy ? (
            <>
              <span style={{ ...headFont, fontWeight: weight, fontSize: wide ? "calc(5.6 * var(--ad-u))" : "calc(7.2 * var(--ad-u))", lineHeight: 1.04 }}>{headline}</span>
              <span className="line-clamp-2" style={{ ...bodyFont, fontSize: "calc(3.3 * var(--ad-u))", lineHeight: 1.35, opacity: 0.75 }}>{body}</span>
              <div className="mt-auto"><Cta /></div>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  if (layout === "stat") {
    // The figure goes on the brand's gradient or its darker surface, so a stat card stands apart from the light ones.
    const bg = gradient ? full.base : luminance(colors.bg) > 0.55 ? colors.fg : colors.bg;
    const fg = gradient ? full.ink : readableOn(bg);
    // The figure is the card: when the accent is as dark or light as the ground, it is set in the text colour.
    const accent = !gradient && contrast(colors.accent, bg) >= 2.5 ? colors.accent : fg;
    const parts = splitFigure(headline);
    return (
      <div className="absolute inset-0 flex flex-col" style={{ background: gradient ? full.css : bg, color: fg, padding: "calc(7 * var(--ad-u))" }}>
        <Logo onDark={lightInk(fg)} />
        {showCopy ? (
          <>
            <div className="my-auto flex flex-col" style={{ gap: "calc(2 * var(--ad-u))" }}>
              {parts ? (
                <>
                  <span style={{ ...headFont, fontWeight: 800, fontSize: "calc(27 * var(--ad-u))", lineHeight: 0.88, letterSpacing: "-0.04em", color: accent }}>{parts.figure}</span>
                  <span style={{ ...headFont, fontWeight: Math.max(weight, 500), fontSize: "calc(6.4 * var(--ad-u))", lineHeight: 1.08 }}>{parts.rest}</span>
                </>
              ) : (
                <span style={{ ...headFont, fontWeight: 800, fontSize: "calc(13 * var(--ad-u))", lineHeight: 0.95, letterSpacing: "-0.03em" }}>{headline}</span>
              )}
            </div>
            <div className="flex items-end justify-between" style={{ gap: "calc(4 * var(--ad-u))" }}>
              <span className="line-clamp-2" style={{ ...bodyFont, fontSize: "calc(3.2 * var(--ad-u))", lineHeight: 1.35, opacity: 0.7 }}>{body}</span>
              <Cta bg={accent} fg={readableOn(accent)} on={bg} />
            </div>
          </>
        ) : null}
      </div>
    );
  }

  if (layout === "quote") {
    // A customer's words run longer than a brand's promise, so long quotes set smaller.
    const size = headline.length > 150 ? 5.4 : headline.length > 100 ? 6.4 : 7.6;
    return (
      <div className="absolute inset-0 flex flex-col" style={{ background: colors.bg, color: colors.fg, padding: "calc(7.5 * var(--ad-u))" }}>
        {props.quoteBy ? <span className="absolute" style={{ top: "calc(7.5 * var(--ad-u))", right: "calc(7.5 * var(--ad-u))" }}><Logo size={4.4} right /></span> : null}
        <span aria-hidden style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 700, fontSize: "calc(30 * var(--ad-u))", lineHeight: 0.8, color: colors.accent, height: "calc(14 * var(--ad-u))" }}>“</span>
        {showCopy ? (
          <>
            <span className="my-auto" style={{ ...headFont, fontWeight: Math.min(weight, 500), fontSize: `calc(${size} * var(--ad-u))`, lineHeight: 1.14 }}>{headline}</span>
            <div className="flex items-center justify-between" style={{ gap: "calc(4 * var(--ad-u))" }}>
              <span className="flex min-w-0 items-center" style={{ gap: "calc(2.4 * var(--ad-u))" }}>
                <span className="shrink-0" style={{ width: "calc(6 * var(--ad-u))", height: "1px", background: "currentColor", opacity: 0.5 }} />
                {props.quoteBy ? (
                  <span className="line-clamp-2" style={{ ...bodyFont, fontSize: "calc(3.2 * var(--ad-u))", lineHeight: 1.3, fontWeight: 500 }}>{props.quoteBy}</span>
                ) : (
                  <Logo size={4.4} />
                )}
              </span>
              <Cta />
            </div>
          </>
        ) : null}
      </div>
    );
  }

  if (layout === "type") {
    // Set on the brand's full colour: the loudest card of a round. One closing word takes the other colour where it reads.
    const bg = full.base;
    const fg = full.ink;
    const loud = weight >= 600;
    const words = headline.trim().split(/\s+/);
    const tail = words.length > 2 ? words.slice(-1).join(" ") : "";
    const lead = tail ? words.slice(0, -1).join(" ") : headline;
    return (
      <div className="absolute inset-0 flex flex-col" style={{ background: full.css, color: fg, padding: "calc(7 * var(--ad-u))" }}>
        <Logo onDark={lightInk(fg)} />
        {showCopy ? (
          <>
            <span className="my-auto" style={{ ...headFont, fontWeight: loud ? 800 : Math.max(weight, 500), fontSize: loud ? "calc(12 * var(--ad-u))" : "calc(13 * var(--ad-u))", lineHeight: 0.94, letterSpacing: loud ? "-0.03em" : "-0.02em", textTransform: loud ? "uppercase" : undefined }}>
              {lead}{tail ? " " : ""}{tail ? <span style={{ color: contrast(colors.bg, bg) >= 3 ? colors.bg : fg }}>{tail}</span> : null}
            </span>
            <div className="flex items-end justify-between" style={{ gap: "calc(4 * var(--ad-u))" }}>
              <span className="line-clamp-2" style={{ ...bodyFont, fontSize: "calc(3.3 * var(--ad-u))", lineHeight: 1.35, opacity: 0.85 }}>{body}</span>
              <Cta bg={fg} fg={bg} on={bg} />
            </div>
          </>
        ) : null}
      </div>
    );
  }

  const pictured = Boolean(image) || icons.length > 0;
  return (
    <div className="absolute inset-0 flex flex-col" style={{ background: colors.bg, color: colors.fg, padding: "calc(6 * var(--ad-u))", gap: "calc(3 * var(--ad-u))" }}>
      <Logo />
      {showCopy ? (
        <>
          <span style={{ ...headFont, fontWeight: weight, fontSize: pictured ? "calc(7.4 * var(--ad-u))" : "calc(9 * var(--ad-u))", lineHeight: 1.02 }}>{headline}</span>
          <span className={pictured ? "line-clamp-2" : "line-clamp-4"} style={{ ...bodyFont, fontSize: "calc(3.5 * var(--ad-u))", lineHeight: 1.35, opacity: 0.8 }}>{body}</span>
          {icons.length ? <Icons className="relative min-h-0 w-full flex-1 overflow-hidden" style={{ borderRadius: "calc(2 * var(--ad-u))" }} /> : image ? <img src={image} alt="" className="min-h-0 w-full flex-1 object-cover" style={{ borderRadius: "calc(2 * var(--ad-u))" }} /> : null}
          <div className={pictured ? "" : "mt-auto"}><Cta /></div>
        </>
      ) : null}
    </div>
  );
}

/** Wide formats are short: type set on the shorter side alone comes out too small there, so it gets a little more. */
export function AdFace(props: AdFaceProps) {
  const unit = props.ratio >= 1.5 ? "1.3cqmin" : "1cqmin";
  return (
    <div className="absolute inset-0" style={{ ["--ad-u" as string]: unit }}>
      <Face {...props} />
    </div>
  );
}
