"use client";

import type { CSSProperties } from "react";
import { fontStack } from "@/lib/brand-fonts";
import { contrast, luminance } from "@/lib/generate/kit-shape";
import type { AdLayout } from "@/lib/generate/layouts";
import { safeTracking } from "@/lib/generate/templates";
import type { KitButton, KitFont } from "@/lib/generate/types";

/*
 * The face of one generated ad, laid out by its layout. Sizes are in container units (cqmin), so the same ad reads the same
 * in a 260 px grid card and in the large preview. The parent sets `container-type: size`.
 */

export type AdFaceProps = {
  layout: AdLayout;
  headline: string;
  body: string;
  cta: string;
  colors: { bg: string; fg: string; accent: string };
  logo: string | null;
  image: string | null;
  brand: string;
  display: KitFont | null;
  text: KitFont | null;
  button: KitButton;
  /** Width over height of the ad. */
  ratio: number;
  /** "Name, Role, Company" under a customer's quote; without it the quote card signs with the logo. */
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

  function Logo({ invert, size = 5.2 }: { invert?: boolean; size?: number }) {
    if (logo) return <img src={logo} alt="" className="w-auto max-w-[42%] object-contain object-left" style={{ height: `calc(${size} * var(--ad-u))`, filter: invert ? "brightness(0) invert(1)" : undefined }} />;
    return <span style={{ ...bodyFont, fontSize: "calc(3.6 * var(--ad-u))", fontWeight: 600 }}>{brand}</span>;
  }

  if (layout === "photo") {
    return (
      <div className="absolute inset-0 overflow-hidden" style={{ background: image ? "#111" : `radial-gradient(120% 90% at 20% 10%, ${colors.accent}, ${colors.bg})` }}>
        {image ? <img src={image} alt="" className="absolute inset-0 size-full object-cover" /> : null}
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.72) 100%)" }} />
        <div className="relative flex h-full flex-col text-white" style={{ padding: "calc(6 * var(--ad-u))" }}>
          <Logo invert />
          {showCopy ? (
            <div className="mt-auto flex flex-col" style={{ gap: "calc(3.4 * var(--ad-u))" }}>
              <span style={{ ...headFont, fontWeight: Math.max(weight, 600), fontSize: "calc(9.4 * var(--ad-u))", lineHeight: 1 }}>{headline}</span>
              <Cta bg="#ffffff" fg="#111216" on="#111216" />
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
          {image
            ? <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
            : <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${colors.accent}, ${colors.bg})` }} />}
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
    // The figure goes on the brand's darker surface when there is one, so a stat card stands apart from the light ones.
    const bg = luminance(colors.bg) > 0.55 ? colors.fg : colors.bg;
    const fg = readableOn(bg);
    // The figure is the card: when the accent is as dark or light as the ground, it is set in the text colour.
    const accent = contrast(colors.accent, bg) >= 2.5 ? colors.accent : fg;
    const parts = splitFigure(headline);
    return (
      <div className="absolute inset-0 flex flex-col" style={{ background: bg, color: fg, padding: "calc(7 * var(--ad-u))" }}>
        <Logo invert={fg === "#ffffff" && Boolean(logo)} />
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
    // Set on the brand's accent: the loudest card of a round. One closing word takes the other colour.
    const bg = colors.accent;
    const fg = readableOn(bg);
    const loud = weight >= 600;
    const words = headline.trim().split(/\s+/);
    const tail = words.length > 2 ? words.slice(-1).join(" ") : "";
    const lead = tail ? words.slice(0, -1).join(" ") : headline;
    return (
      <div className="absolute inset-0 flex flex-col" style={{ background: bg, color: fg, padding: "calc(7 * var(--ad-u))" }}>
        <Logo invert={fg === "#ffffff" && Boolean(logo)} />
        {showCopy ? (
          <>
            <span className="my-auto" style={{ ...headFont, fontWeight: loud ? 800 : Math.max(weight, 500), fontSize: loud ? "calc(12 * var(--ad-u))" : "calc(13 * var(--ad-u))", lineHeight: 0.94, letterSpacing: loud ? "-0.03em" : "-0.02em", textTransform: loud ? "uppercase" : undefined }}>
              {lead}{tail ? " " : ""}{tail ? <span style={{ color: colors.bg }}>{tail}</span> : null}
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

  return (
    <div className="absolute inset-0 flex flex-col" style={{ background: colors.bg, color: colors.fg, padding: "calc(6 * var(--ad-u))", gap: "calc(3 * var(--ad-u))" }}>
      <Logo />
      {showCopy ? (
        <>
          <span style={{ ...headFont, fontWeight: weight, fontSize: image ? "calc(7.4 * var(--ad-u))" : "calc(9 * var(--ad-u))", lineHeight: 1.02 }}>{headline}</span>
          <span className={image ? "line-clamp-2" : "line-clamp-4"} style={{ ...bodyFont, fontSize: "calc(3.5 * var(--ad-u))", lineHeight: 1.35, opacity: 0.8 }}>{body}</span>
          {image ? <img src={image} alt="" className="min-h-0 w-full flex-1 object-cover" style={{ borderRadius: "calc(2 * var(--ad-u))" }} /> : null}
          <div className={image ? "" : "mt-auto"}><Cta /></div>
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
