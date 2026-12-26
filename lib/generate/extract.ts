import { launchBrowser } from "@/lib/render/browser";
import sharp from "sharp";
import { NOT_A_BUTTON, assignButtons, assignColors, assignFonts, guessVisual } from "@/lib/generate/kit-shape";
import { classifyPalette } from "@/lib/generate/intent";
import { asButton } from "@/lib/generate/cta";
import { askJudge, judgeReady } from "@/lib/generate/judge";
import { composeText } from "@/lib/generate/providers";
import { withLogoVersions } from "@/lib/generate/logo-versions";
import type { SiteLook } from "@/lib/generate/look";
import { readPaint, type RawPaint } from "@/lib/generate/paint";
import { mockKit, publicSiteUrl } from "@/lib/generate/scrape";
import { asQuotes, blankKitFields, coerceBusiness, type BrandKit, type KitQuote, type KitButton, type KitColor, type KitFont, type KitLogo, type VisualStyle } from "@/lib/generate/types";

export type KitFound = {
  name?: string;
  logo?: KitLogo;
  colors?: KitColor[];
  fonts?: KitFont[];
  buttons?: KitButton[];
  visual?: VisualStyle;
};

export type ExtractEvent = { stage: string } | { kit: BrandKit } | { error: string } | { found: KitFound };

type PageFacts = {
  title: string;
  /** What the site calls itself in its own page data, when it says. */
  siteName: string;
  description: string;
  headings: string[];
  paragraphs: string[];
  ctas: string[];
  fonts: string[];
  fontLinks: string[];
  /** Weighted color use: count is painted area and text length, uses is how many elements carry it. */
  colors: { hex: string; count: number; uses: number }[];
  /** Custom properties named like brand, accent, primary or link, resolved to hex. */
  tokens: { name: string; hex: string }[];
  design: {
    surfaces: { bg: string; text: string | null; where: string }[];
    fills: { fill: string | null; text: string | null; border: string | null; radius: number; padding: string; label: string; treatment: "fill" | "outline" | "ghost"; hasIcon: boolean; casing: "upper" | "lower" | "title" | "as-typed"; top: number; header: boolean; on: string | null }[];
    buttonFills: { fill: string | null; text: string | null; border: string | null; radius: number; padding: string; label: string; treatment: "fill" | "outline" | "ghost"; hasIcon: boolean; casing: "upper" | "lower" | "title" | "as-typed" }[];
    display: { family: string; weight: number; sizePx: number | null; letterSpacing: string | null } | null;
    text: { family: string; weight: number; sizePx: number | null; letterSpacing: string | null } | null;
    link: string | null;
    /** Text colors of plain (unfilled) links, most used first. */
    links: { hex: string; count: number }[];
    logoLight: string | null;
    logoDark: string | null;
  };
  /** Large colored areas and buttons, each with its gradient or solid color. */
  paints: RawPaint[];
  logoUrl: string | null;
  logoSvg: string | null;
  icons: string[];
  ogImage: string | null;
  links: string[];
  /** Alt text of logo images outside the header and footer: usually the "trusted by" strip. */
  customerLogos: string[];
  /** Text blocks that look like customer quotes, with the name and role printed around them. */
  quoteBlocks: string[];
};

export const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function jpegData(buffer: Buffer, height?: number): Promise<string> {
  try {
    const meta = await sharp(buffer).rotate().metadata();
    let image = sharp(buffer).rotate();
    if (height && meta.height && meta.width) {
      image = sharp(buffer).rotate().extract({ left: 0, top: 0, width: meta.width, height: Math.min(height, meta.height) });
    }
    const out = await image.resize({ width: 960, withoutEnlargement: true }).jpeg({ quality: 58 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return `data:image/jpeg;base64,${buffer.toString("base64")}`;
  }
}

function uniqueTexts(values: string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    const text = value.replace(/\s+/g, " ").trim();
    if (text.length < 2) continue;
    const half = Math.floor(text.length / 2);
    const left = text.slice(0, half).trim();
    const cleaned = left.length > 18 && text.slice(half).includes(left.slice(0, 18)) ? left : text;
    if (out.some((item) => item === cleaned || (cleaned.length > 24 && item.startsWith(cleaned.slice(0, 24))))) continue;
    out.push(cleaned);
  }
  return out;
}

export function sameSite(from: string, to: string): boolean {
  try {
    const a = new URL(from);
    const b = new URL(to);
    return a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");
  } catch {
    return false;
  }
}

export async function dismissCookies(page: import("playwright").Page) {
  const selectors = ["#onetrust-accept-btn-handler", "button[id*='accept' i]", "button[data-testid*='accept' i]"];
  for (const selector of selectors) {
    const node = page.locator(selector).first();
    if (await node.isVisible().catch(() => false)) {
      await node.click({ timeout: 1000 }).catch(() => undefined);
      await page.waitForTimeout(400);
      return;
    }
  }
  // Banners from site builders and CMPs without ids: match the button by its words.
  const accept = page.getByRole("button", { name: /^\s*(accept|accept all|accept all cookies|accept cookies|allow all|allow all cookies|i agree|agree|got it|ok|okay)\s*$/i }).first();
  if (await accept.isVisible().catch(() => false)) {
    await accept.click({ timeout: 1000 }).catch(() => undefined);
    await page.waitForTimeout(400);
  }
}

/**
 * Wait until the page is styled before reading colors. At DOMContentLoaded stylesheets, web fonts and client-rendered
 * navigation may still be missing, and computed styles then fall back to browser defaults (white, link blue, button grey).
 */
export async function settle(page: import("playwright").Page, budgetMs: number) {
  const started = Date.now();
  await page.waitForLoadState("load", { timeout: budgetMs }).catch(() => undefined);
  const left = Math.max(500, budgetMs - (Date.now() - started));
  // A string, not a function: the bundler may wrap functions in helpers that do not exist in the page.
  await page
    .waitForFunction("Array.from(document.querySelectorAll(\"link[rel~='stylesheet']\")).every((node) => node.sheet || node.disabled || node.media === 'print')", undefined, { timeout: left })
    .catch(() => undefined);
  await page.evaluate("Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 2000))])").catch(() => undefined);
  await page.waitForTimeout(500);
}

async function readPage(page: import("playwright").Page): Promise<PageFacts> {
  return page.evaluate(new Function(`
    // Any CSS color (rgb, color(), oklch, lab...) to {r,g,b,a}. Chrome keeps modern color spaces in computed style, so a 1px canvas converts them.
    const paint = document.createElement("canvas");
    paint.width = 1;
    paint.height = 1;
    const ink = paint.getContext("2d", { willReadFrequently: true });
    const parsed = new Map();
    function parseColor(input) {
      const key = String(input || "").trim();
      if (!key || key === "transparent" || key === "none" || key === "currentcolor") return null;
      if (parsed.has(key)) return parsed.get(key);
      let out = null;
      const match = key.match(/^rgba?\\(([^)]+)\\)$/);
      if (match) {
        const parts = match[1].split(/[\\s,\\/]+/).filter(Boolean).map((item) => Number.parseFloat(item));
        if (parts.length >= 3 && parts.every((item) => !Number.isNaN(item))) out = { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
      } else if (ink) {
        ink.clearRect(0, 0, 1, 1);
        ink.fillStyle = "rgba(0, 0, 0, 0)";
        ink.fillStyle = key;
        ink.fillRect(0, 0, 1, 1);
        const data = ink.getImageData(0, 0, 1, 1).data;
        out = { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
      }
      parsed.set(key, out);
      return out;
    }
    function hexOf(input, minAlpha) {
      const color = parseColor(input);
      if (!color || color.a < (minAlpha == null ? 0.45 : minAlpha)) return null;
      return "#" + [color.r, color.g, color.b].map((item) => Math.max(0, Math.min(255, Math.round(item))).toString(16).padStart(2, "0")).join("");
    }
    // What a browser paints when the site styles nothing: link blue, visited purple, active red, native button face.
    const DEFAULT_TEXT = new Set(["#0000ee", "#551a8b", "#ee0000"]);
    const BUTTON_FACE = new Set(["#efefef", "#f0f0f0", "#e9e9ed"]);
    const COLOR_TOKEN = /(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\([^()]*\\)|#[0-9a-fA-F]{3,8}\\b/g;
    function gradientStops(image) {
      if (!image || image === "none" || !/gradient\\(/.test(image)) return [];
      return (String(image).match(COLOR_TOKEN) || []).map((token) => hexOf(token)).filter(Boolean);
    }
    /** The paint of an element's box: a solid background, or the middle stop of a gradient laid over it. */
    function fillOf(node, style) {
      const css = style || getComputedStyle(node);
      const stops = gradientStops(css.backgroundImage);
      if (stops.length) return { hex: stops[Math.floor(stops.length / 2)], stops };
      const solid = hexOf(css.backgroundColor);
      if (!solid) return null;
      if (BUTTON_FACE.has(solid) && /^(BUTTON|INPUT|SELECT)$/.test(node.tagName) && css.appearance !== "none") return null;
      return { hex: solid, stops: [] };
    }
    /** The color behind a node: its own fill or the nearest ancestor's, so transparent buttons and wrappers fall through to what is painted. */
    function backdrop(node) {
      for (let current = node; current && current.nodeType === 1; current = current.parentElement) {
        const fill = fillOf(current);
        if (fill) return fill.hex;
      }
      return "#ffffff";
    }
    const CONSENT = /cookie|consent|gdpr|onetrust|didomi|cookiebot|usercentrics|termly|osano|iubenda|truste|cmp-banner|privacy-banner/i;
    const consentSeen = new WeakMap();
    function inConsent(node) {
      if (!node || node === document.body || node === document.documentElement) return false;
      if (consentSeen.has(node)) return consentSeen.get(node);
      const cls = typeof node.className === "string" ? node.className : (node.getAttribute && node.getAttribute("class")) || "";
      const own = CONSENT.test((node.id || "") + " " + cls + " " + ((node.getAttribute && node.getAttribute("aria-label")) || ""));
      const result = own || inConsent(node.parentElement);
      consentSeen.set(node, result);
      return result;
    }
    function shown(node, rect, withOpacity) {
      const box = rect || node.getBoundingClientRect();
      if (box.width < 8 || box.height < 8) return false;
      if (box.right <= 0 || box.left >= window.innerWidth) return false;
      if (node.checkVisibility && !node.checkVisibility({ opacityProperty: !!withOpacity, visibilityProperty: true })) return false;
      return true;
    }
    /** The color the words are painted in. Site builders put the text in a child, so the anchor itself often keeps the browser's link blue. */
    function labelColor(node) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      let text = walker.nextNode();
      while (text) {
        const owner = text.parentElement;
        if (text.nodeValue && text.nodeValue.trim() && owner && owner.getBoundingClientRect().width >= 2) {
          const hex = hexOf(getComputedStyle(owner).color);
          if (hex && !DEFAULT_TEXT.has(hex)) return hex;
        }
        text = walker.nextNode();
      }
      const own = hexOf(getComputedStyle(node).color);
      return own && !DEFAULT_TEXT.has(own) ? own : null;
    }
    function ownText(node) {
      let length = 0;
      for (const child of Array.from(node.childNodes)) if (child.nodeType === 3 && child.nodeValue) length += child.nodeValue.trim().length;
      return length;
    }
    function abs(value) {
      if (!value) return null;
      try { return new URL(value, location.href).href; } catch (error) { return null; }
    }
    // Weighted color use across the rendered page: painted area for fills and gradients, length for text, edge for borders, and SVG paint.
    const colors = new Map();
    const uses = new Map();
    function weigh(hex, amount) {
      if (!hex || DEFAULT_TEXT.has(hex) || !(amount > 0)) return;
      colors.set(hex, (colors.get(hex) || 0) + amount);
      uses.set(hex, (uses.get(hex) || 0) + 1);
    }
    const screenArea = window.innerWidth * window.innerHeight;
    const everything = document.body ? document.body.getElementsByTagName("*") : [];
    const scanLimit = Math.min(everything.length, 5000);
    for (let index = 0; index < scanLimit; index += 1) {
      const node = everything[index];
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|IFRAME|IMG|VIDEO|PICTURE|SOURCE)$/i.test(node.tagName)) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (node.checkVisibility && !node.checkVisibility({ visibilityProperty: true })) continue;
      if (inConsent(node)) continue;
      const style = getComputedStyle(node);
      const area = Math.min(rect.width * rect.height, screenArea);
      if (node instanceof SVGElement) {
        if (node.tagName.toLowerCase() === "svg") continue;
        weigh(hexOf(style.fill), Math.min(area, 40000) / 400);
        if (style.stroke !== "none") weigh(hexOf(style.stroke), Math.min(rect.width + rect.height, 400) / 40);
        continue;
      }
      const fill = fillOf(node, style);
      if (fill && fill.stops.length) for (const stop of fill.stops) weigh(stop, area / 2000 / fill.stops.length);
      else if (fill) weigh(fill.hex, area / 2000);
      const borderWidth = Number.parseFloat(style.borderTopWidth) || 0;
      if (borderWidth >= 1 && style.borderTopStyle !== "none") weigh(hexOf(style.borderTopColor), Math.min((rect.width + rect.height) * 2 * borderWidth, 4000) / 400);
      const letters = ownText(node);
      if (letters) weigh(hexOf(style.color), letters * (Number.parseFloat(style.fontSize) || 16) / 200);
    }
    // How the site paints its large areas and its buttons: a gradient, or one solid color.
    function solidUnder(node) {
      for (let current = node; current && current.nodeType === 1; current = current.parentElement) {
        const hex = hexOf(getComputedStyle(current).backgroundColor);
        if (hex) return hex;
      }
      return "#ffffff";
    }
    const paints = [];
    for (let index = 0; index < scanLimit && paints.length < 120; index += 1) {
      const node = everything[index];
      if (node instanceof SVGElement || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|IFRAME|IMG|VIDEO|PICTURE|SOURCE|CANVAS)$/i.test(node.tagName)) continue;
      const style = getComputedStyle(node);
      const image = /gradient\\(/.test(style.backgroundImage) && !/text/.test(style.webkitBackgroundClip || style.backgroundClip || "") ? style.backgroundImage : null;
      const own = hexOf(style.backgroundColor);
      if (!image && !own) continue;
      const rect = node.getBoundingClientRect();
      const left = Math.max(0, rect.left);
      const top = Math.max(0, rect.top + window.scrollY);
      const seen = { x: Math.round(left), y: Math.round(top), w: Math.round(Math.min(window.innerWidth, rect.right) - left), h: Math.round(rect.bottom + window.scrollY - top) };
      const zone = seen.w >= window.innerWidth * 0.4 && seen.h >= 200;
      const label = zone ? "" : (node.textContent || "").trim();
      const button = !zone && seen.w >= 56 && seen.h >= 24 && seen.h <= 90 && label.length > 1 && label.length <= 32 && !!node.closest("a, button, [role='button']");
      if (!zone && !button) continue;
      if (Number.parseFloat(style.opacity) < 0.3 || inConsent(node) || !shown(node, rect)) continue;
      paints.push({ image: image && image.length <= 1600 ? image : null, base: own || solidUnder(node.parentElement), width: Math.round(rect.width), height: Math.round(rect.height), seen, kind: zone ? "zone" : "button" });
    }
    // Design tokens: custom properties named brand, accent, primary, cta or link, resolved on the root.
    const tokenNames = new Set();
    let ruleBudget = 20000;
    function collectTokens(list) {
      for (const rule of Array.from(list)) {
        if (ruleBudget-- <= 0) return;
        if (rule.style) for (const name of Array.from(rule.style)) if (name && name.startsWith("--") && /brand|accent|primary|cta|link/i.test(name) && !/hover|active|pressed|focus|disabled|tint|subtle|overlay|shadow|visited/i.test(name)) tokenNames.add(name);
        if (rule.cssRules) collectTokens(rule.cssRules);
      }
    }
    for (const sheet of Array.from(document.styleSheets)) {
      let rules;
      try { rules = sheet.cssRules; } catch (error) { continue; }
      if (rules) collectTokens(rules);
    }
    const rootStyle = getComputedStyle(document.documentElement);
    const bodyStyle = document.body ? getComputedStyle(document.body) : rootStyle;
    const tokens = [];
    for (const name of Array.from(tokenNames).slice(0, 400)) {
      const raw = (rootStyle.getPropertyValue(name) || bodyStyle.getPropertyValue(name)).trim();
      if (!raw || raw.length > 60) continue;
      let value = raw;
      if (/^\\d+(\\.\\d+)?(deg)?\\s+\\d+(\\.\\d+)?%\\s+\\d+(\\.\\d+)?%$/.test(raw)) value = "hsl(" + raw + ")";
      else if (/^\\d{1,3}[\\s,]+\\d{1,3}[\\s,]+\\d{1,3}$/.test(raw)) value = "rgb(" + raw.split(/[\\s,]+/).join(", ") + ")";
      else if (!/^(#|rgb|hsl|hwb|lab|lch|oklab|oklch|color\\(|[a-z]+$)/i.test(raw)) continue;
      const hex = hexOf(value);
      if (hex) tokens.push({ name, hex });
    }
    function family(node) {
      if (!node) return "";
      return (getComputedStyle(node).fontFamily.split(",")[0] || "").replace(/["']/g, "").trim();
    }
    const fonts = [family(document.body), family(document.querySelector("h1")), family(document.querySelector("p")), family(document.querySelector("button"))].filter((item) => item && !/inherit|initial/i.test(item));
    const fontLinks = Array.from(document.querySelectorAll("link[href]")).map((node) => node.href).filter((href) => /fonts\\.google|use\\.typekit|fonts\\.adobe|fontshare/i.test(href));
    for (const sheet of Array.from(document.styleSheets)) {
      let rules;
      try { rules = sheet.cssRules; } catch (error) { continue; }
      for (const rule of Array.from(rules)) {
        const face = rule.cssText.match(/font-family:\\s*["']?([^;"']+)/i);
        if (rule.cssText.includes("@font-face") && face) fonts.push(face[1].trim());
      }
    }
    function textOf(node) { return (node.textContent || "").replace(/\\s+/g, " ").trim(); }
    const headings = Array.from(document.querySelectorAll("h1, h2, p, div")).map((node) => ({ text: textOf(node), size: Number.parseFloat(getComputedStyle(node).fontSize) || 0, kids: node.querySelectorAll("h1, h2, p").length })).filter((item) => item.kids === 0 && item.size >= 32 && item.text.length > 12 && item.text.length < 140).sort((a, b) => b.size - a.size).slice(0, 4).map((item) => item.text).concat(Array.from(document.querySelectorAll("h1, h2")).map(textOf).filter((item) => item.length > 8 && item.length < 160)).slice(0, 8);
    const paragraphs = Array.from(document.querySelectorAll("main p, header p, section p, p")).map(textOf).filter((item) => item.length > 40 && item.length < 280).slice(0, 6);
    // Testimonials: a blockquote, a block named like a quote or review, or a line that opens with a quote mark.
    // The block around it is kept too, since that is where the person's name and role are printed.
    const quoteBlocks = (() => {
      const seen = new Set();
      const out = [];
      const marked = Array.from(document.querySelectorAll("blockquote, q, [class*='testimonial' i], [class*='quote' i], [class*='review' i], p, h3, h4, div"))
        .filter((node) => {
          if (node.closest("header, nav, footer")) return false;
          const text = textOf(node);
          if (text.length < 40 || text.length > 600) return false;
          if (node.matches("blockquote, q, [class*='testimonial' i], [class*='quote' i], [class*='review' i]")) return true;
          return node.children.length === 0 && /^[“"„«]/.test(text);
        });
      for (const node of marked) {
        let block = node;
        const own = textOf(node).length;
        for (let step = 0; step < 3 && block.parentElement; step += 1) {
          const up = textOf(block.parentElement).length;
          if (up > Math.max(700, own * 2.5)) break;
          block = block.parentElement;
        }
        // innerText keeps the break between the quote, the name and the role, which textContent runs together.
        const text = String(block.innerText || "").replace(/\\s+/g, " ").trim() || textOf(block);
        if (text.length > 700 || seen.has(text)) continue;
        seen.add(text);
        out.push(text);
        if (out.length >= 10) break;
      }
      return out;
    })();
    const ctas = Array.from(new Set(Array.from(document.querySelectorAll("button, a")).filter((node) => { const text = textOf(node); const weight = Number.parseFloat(getComputedStyle(node).fontWeight) || 400; return text.length > 2 && text.length < 36 && (node.tagName === "BUTTON" || weight >= 600 || /button|btn|cta/i.test(String(node.className))); }).map(textOf))).slice(0, 8);
    // The brand's own mark: the image in the link home at the top left wins over customer logos in a nav or menu.
    function isHome(link) {
      if (!link) return false;
      const raw = (link.getAttribute("href") || "").trim();
      if (raw === "/" || raw === "./" || raw === ".") return true;
      if (!raw || raw.startsWith("#")) return false;
      try { const url = new URL(raw, location.href); return url.origin === location.origin && (url.pathname === "/" || url.pathname === "") ; } catch (error) { return false; }
    }
    const logoCandidates = Array.from(document.querySelectorAll("img, svg")).filter((node) => !(node.parentElement && node.parentElement.closest("svg"))).map((node) => {
      const box = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      if (box.width < 16 || box.height < 8 || box.top + window.scrollY > 200 || style.visibility === "hidden" || style.opacity === "0") return null;
      const named = (value) => String(value || "").toLowerCase().includes("logo");
      const label = (node.getAttribute("alt") || node.getAttribute("aria-label") || "") + " " + (node.closest("a") ? node.closest("a").getAttribute("aria-label") || "" : "");
      let score = 0;
      if (isHome(node.closest("a"))) score += 6;
      if (node.closest("[class*='logo' i], [id*='logo' i]") || named(label) || named(node.getAttribute("class"))) score += 3;
      if (node.closest("header, nav, [role='banner']")) score += 1;
      if (node.closest("[class*='marquee' i], [class*='ticker' i], [class*='clients' i], [class*='customers' i], [class*='trusted' i]")) score -= 8;
      if (node.tagName.toLowerCase() === "svg" && box.width < 40 && score < 6) return null;
      score -= box.left / 400;
      return { node, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    const logoPick = logoCandidates.length && logoCandidates[0].score > 0 ? logoCandidates[0].node : null;
    const logoImg = logoPick && logoPick.tagName.toLowerCase() === "img" ? logoPick : null;
    const logoSvg = logoPick && logoPick.tagName.toLowerCase() === "svg" ? logoPick : null;
    const icons = Array.from(document.querySelectorAll("link[rel]")).flatMap((node) => {
      const href = abs(node.getAttribute("href"));
      if (!href) return [];
      if (/apple-touch-icon|icon|mask-icon/i.test(node.rel)) return [href];
      return [];
    });
    const description = (document.querySelector("meta[name='description']") || {}).content
      || (document.querySelector("meta[property='og:description']") || {}).content
      || "";
    const og = document.querySelector("meta[property='og:image']");
    /** The text color that sits directly on a surface, so a white page does not inherit the white of a dark banner above it. */
    function textOn(node, bg) {
      const candidates = node.querySelectorAll("h1, h2, h3, h4, p, li, span, a");
      const limit = Math.min(candidates.length, 300);
      const tally = new Map();
      for (let index = 0; index < limit; index += 1) {
        const item = candidates[index];
        const letters = ownText(item);
        if (!letters || inConsent(item) || !shown(item)) continue;
        if (backdrop(item) !== bg) continue;
        const hex = hexOf(getComputedStyle(item).color);
        if (hex && !DEFAULT_TEXT.has(hex)) tally.set(hex, (tally.get(hex) || 0) + letters);
      }
      let best = null;
      for (const [hex, count] of tally) if (!best || count > best[1]) best = [hex, count];
      return best ? best[0] : null;
    }
    function surface(node, where) {
      if (!node || inConsent(node)) return null;
      const fill = fillOf(node);
      const bg = fill ? fill.hex : where === "body" ? hexOf(getComputedStyle(document.documentElement).backgroundColor) || "#ffffff" : null;
      if (!bg) return null;
      return { bg, text: textOn(node, bg), where };
    }
    // The hero is often a div with its own paint, or a gradient behind the content: look at what is painted a little below the nav.
    function heroSurfaces() {
      const out = [];
      const points = [[0.08, 0.4], [0.5, 0.55], [0.92, 0.4], [0.5, 0.85]];
      for (const point of points) {
        const stack = document.elementsFromPoint(window.innerWidth * point[0], window.innerHeight * point[1]);
        for (const node of stack) {
          if (inConsent(node)) continue;
          if (/^(IMG|VIDEO|CANVAS|PICTURE)$/i.test(node.tagName)) break;
          const fill = fillOf(node);
          if (!fill) continue;
          const rect = node.getBoundingClientRect();
          if (rect.width < window.innerWidth * 0.5 || rect.height < 200) continue;
          out.push({ bg: fill.hex, text: textOn(node, fill.hex), where: "hero" });
          break;
        }
      }
      return out;
    }
    // Full-width painted blocks further down: site builders use divs, not section tags.
    function blockSurfaces() {
      const out = [];
      const limit = Math.min(everything.length, 5000);
      for (let index = 0; index < limit && out.length < 8; index += 1) {
        const node = everything[index];
        if (node instanceof SVGElement || /^(IMG|VIDEO|CANVAS|PICTURE|BUTTON|A)$/i.test(node.tagName)) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width < window.innerWidth * 0.8 || rect.height < 240) continue;
        if (inConsent(node) || !shown(node, rect)) continue;
        const fill = fillOf(node);
        if (!fill || out.some((item) => item.bg === fill.hex)) continue;
        out.push({ bg: fill.hex, text: textOn(node, fill.hex), where: "section" });
      }
      return out;
    }
    function fontOf(node) {
      if (!node) return null;
      const style = getComputedStyle(node);
      const family = (style.fontFamily.split(",")[0] || "").replace(/["']/g, "").trim();
      if (!family) return null;
      return { family, weight: Number.parseFloat(style.fontWeight) || 400, sizePx: Number.parseFloat(style.fontSize) || null, letterSpacing: style.letterSpacing && style.letterSpacing !== "normal" ? style.letterSpacing : null };
    }
    const controls = Array.from(document.querySelectorAll("button, a, [role='button'], input[type='submit']")).map((node) => {
      if (inConsent(node)) return null;
      const style = getComputedStyle(node);
      const label = node.tagName === "INPUT" ? String(node.value || "").trim() : textOf(node);
      if (label.length < 2 || label.length > 32) return null;
      const paint = fillOf(node, style);
      const bg = paint ? paint.hex : null;
      const borderW = Number.parseFloat(style.borderTopWidth) || 0;
      const border = borderW >= 1 && style.borderTopStyle !== "none" ? hexOf(style.borderTopColor) : null;
      const rect = node.getBoundingClientRect();
      const hidden = !shown(node, rect, true);
      const letters = label.replace(/[^A-Za-z]/g, "");
      const casing = letters && letters === letters.toUpperCase() ? "upper" : letters && letters === letters.toLowerCase() ? "lower" : "as-typed";
      const top = Math.round(rect.top + window.scrollY);
      return {
        fill: bg,
        text: labelColor(node),
        border: border && !DEFAULT_TEXT.has(border) ? border : null,
        radius: Number.parseFloat(style.borderTopLeftRadius) || 0,
        padding: style.padding || "10px 16px",
        label,
        treatment: bg ? "fill" : border ? "outline" : "ghost",
        hasIcon: !!node.querySelector("svg") || /[→›»➔]/.test(label),
        casing,
        top,
        on: node.parentElement ? backdrop(node.parentElement) : null,
        header: !!node.closest("header, nav, [role='banner']") || (top < 140 && rect.top < 140),
        hidden,
      };
    }).filter(Boolean).sort((a, b) => a.top - b.top);
    const buttonSource = controls.filter((item) => !item.hidden && !/^skip to\\b/i.test(item.label));
    const fills = buttonSource.slice(0, 24).map((item) => { const copy = Object.assign({}, item); delete copy.hidden; return copy; });
    const buttonFills = buttonSource.filter((item) => item.treatment === "fill").slice(0, 6).concat(buttonSource.filter((item) => item.treatment !== "fill").slice(0, 4)).map((item) => { const copy = Object.assign({}, item); delete copy.hidden; return copy; });
    // Plain text links: inline links in copy count more than nav items.
    const linkUse = new Map();
    for (const node of Array.from(document.querySelectorAll("a[href]")).slice(0, 400)) {
      if (inConsent(node) || fillOf(node) || !shown(node, null, false)) continue;
      const hex = labelColor(node);
      if (!hex) continue;
      const weight = node.closest("p, li") && !node.closest("nav, header, footer") ? 3 : 1;
      linkUse.set(hex, (linkUse.get(hex) || 0) + weight);
    }
    const links = Array.from(linkUse.entries()).map(([hex, count]) => ({ hex, count })).sort((a, b) => b.count - a.count).slice(0, 6);
    const imgs = Array.from(document.querySelectorAll("header img, nav img, [class*='logo' i] img"));
    function named(pattern) {
      const hit = imgs.find((img) => pattern.test(((img.getAttribute("alt") || "") + " " + (img.className || "") + " " + (img.getAttribute("src") || ""))));
      return hit ? abs(hit.currentSrc || hit.getAttribute("src")) : null;
    }
    return {
      title: document.title || "",
      siteName: (document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") || document.querySelector('meta[name="application-name"]')?.getAttribute("content") || "").trim().slice(0, 80),
      description: description || "",
      headings,
      paragraphs,
      ctas,
      fonts: Array.from(new Set(fonts)).slice(0, 6),
      fontLinks,
      colors: Array.from(colors.entries()).map(([hex, count]) => ({ hex, count: Math.round(count * 10) / 10, uses: uses.get(hex) || 0 })).filter((item) => item.count >= 1).sort((a, b) => b.count - a.count).slice(0, 40),
      tokens: tokens.slice(0, 80),
      paints,
      design: {
        surfaces: [surface(document.body, "body"), surface(document.querySelector("header") || document.querySelector("nav"), "header")].concat(heroSurfaces(), Array.from(document.querySelectorAll("section")).filter((node) => shown(node)).slice(0, 6).map((node) => surface(node, "section")), blockSurfaces()).filter(Boolean),
        fills,
        buttonFills,
        display: fontOf(document.querySelector("h1")) || fontOf(document.querySelector("h2")),
        text: fontOf(document.querySelector("p")) || fontOf(document.body),
        link: links[0] ? links[0].hex : null,
        links,
        logoLight: named(/light|white/i),
        logoDark: named(/dark/i),
      },
      logoUrl: abs((logoImg && (logoImg.currentSrc || logoImg.getAttribute("src"))) || null),
      logoSvg: logoSvg && logoSvg.outerHTML.length < 20000 ? logoSvg.outerHTML : null,
      icons,
      ogImage: abs(og ? og.getAttribute("content") : null),
      links: Array.from(document.querySelectorAll("a[href]")).map((node) => node.href),
      customerLogos: Array.from(new Set(Array.from(document.querySelectorAll("main img, section img")).filter((img) => { if (img.closest("header, nav, footer")) return false; const box = img.getBoundingClientRect(); return box.height > 0 && box.height <= 80 && box.width >= 40 && box.width >= box.height * 1.25; }).map((img) => (img.getAttribute("alt") || "").replace(/\\s*(logo|logotype|icon)\\s*$/i, "").trim()).filter((alt) => alt.length > 1 && alt.length < 40 && !/^(image|photo|picture|screenshot|avatar|hero)/i.test(alt)))).slice(0, 24),
      quoteBlocks,
    };
  `) as () => PageFacts);
}

function colorsOf(facts: PageFacts): KitColor[] {
  return assignColors({ surfaces: facts.design.surfaces, fills: facts.design.fills, link: facts.design.link, links: facts.design.links, palette: facts.colors, tokens: facts.tokens });
}

function pickPages(home: string, links: string[]): string[] {
  const want = [/pricing/i, /product|features|platform|solutions/i, /customers|case-stud|stories/i];
  const found: string[] = [];
  for (const pattern of want) {
    const match = links.find((href) => sameSite(home, href) && pattern.test(href) && href !== home && !found.includes(href));
    if (match) found.push(match.split("#")[0]);
  }
  return found.slice(0, 3);
}

const PROFILE_PROMPT = [
  "You read the crawled pages of one company's website and describe the business for an ad generator.",
  "Use only what the pages say. Leave a field empty rather than guess. Never invent numbers, prices or customers.",
  "JSON only, no markdown:",
  '{"summary":"one sentence: what the company is and does","sellsTo":"b2b|b2c|both","category":"","audience":"","voice":"how they write, in one sentence",',
  '"products":[{"name":"","detail":"one line","price":"as written on the site, or empty"}],',
  '"buyers":[{"name":"segment, e.g. Heads of marketing at SaaS scale-ups","detail":"why they buy","share":"rough percent of buyers as a number, or null"}],',
  '"positioning":"how they place themselves against the alternatives","problem":"the problem they solve","edge":"what they claim only they do",',
  '"claims":["promises they make"],"proof":["numbers, awards, ratings, named results, exactly as written"],"customers":["customer company names shown on the site"],',
  '"quotes":[{"text":"a customer quote, copied character for character","name":"who said it","role":"their job title","company":"their company"}]}',
  "At most 8 products, 4 buyer segments, 5 claims, 5 proof lines, 12 customers and 4 quotes.",
  "A product is something the company sells, by its name. A price plan or tier (Free, Pro, Standard, Enterprise) is not a product. A customer is a company that uses the product: a name in an example or a template the product shows is not a customer.",
  "Quotes come only from the \"Customer quotes on the pages\" lines, from a named customer, never the company praising itself. Copy the words exactly; leave quotes empty if there are none.",
].join("\n");

type ProfileAnswer = {
  summary?: string; sellsTo?: string; category?: string; audience?: string; voice?: string;
  products?: { name?: string; detail?: string; price?: string }[];
  buyers?: { name?: string; detail?: string; share?: number | string | null }[];
  positioning?: string; problem?: string; edge?: string;
  claims?: string[]; proof?: string[]; customers?: string[];
  quotes?: { text?: string; name?: string; role?: string; company?: string }[];
};

/**
 * The brand's name from the page title. Titles run "What we do | Keywords | Name" as often as "Name – What we do", so the
 * part that the domain spells wins, then what the site calls itself in its own page data; failing those, a short part over
 * a long descriptive one. A title that is one list of what the product does ("Notes, Chat, Dictation") names nobody: the
 * domain does.
 */
export function brandName(title: string, hostname: string, siteName = ""): string {
  const host = hostname.replace(/^www\./, "").split(".")[0]?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
  // "Audienceful: Agentic Email Marketing" names itself before a colon too.
  const parts = (title || "").split(/\s+[|–—·•-]\s+|:\s+/).map((part) => part.replace(/&amp;/g, "&").trim()).filter(Boolean);
  const own = siteName.replace(/&amp;/g, "&").trim();
  if (!parts.length) return own || hostname.replace(/^www\./, "");
  const spells = (part: string) => {
    const word = part.toLowerCase().replace(/[^a-z0-9]/g, "");
    return word.length >= 2 && word.length <= 24 && (host.startsWith(word) || word.startsWith(host));
  };
  const spelled = parts.find(spells);
  if (spelled) return spelled.slice(0, 80);
  if (own && own.split(/\s+/).length <= 4) return own.slice(0, 80);
  if (parts.length === 1 && /,/.test(parts[0]) && host.length >= 3) return host[0].toUpperCase() + host.slice(1);
  const words = (part: string) => part.split(/\s+/).length;
  if (words(parts[0]) > 3) {
    const short = parts.find((part) => words(part) <= 3);
    if (short) return short.slice(0, 80);
  }
  return parts[0].slice(0, 80);
}

const NOT_A_COMPANY = /\b(e-?mails?|templates?|newsletters?|notes|logos?|customers?|clients?|images?|pictures?|screenshots?|photos?|icons?|illustrations?|banners?|avatars?|launch|welcome|placeholder|untitled)\b/i;

/**
 * The names a site shows as its customers, kept only where they read as a company's name. The text beside a logo is as often
 * "Customer logo", and a gallery of what the product makes ("Coffee maker launch email") sits in the same kind of row.
 */
export function companyNames(names: string[], most = 12): string[] {
  const out: string[] = [];
  for (const raw of names) {
    const name = String(raw ?? "").replace(/\s+logo$/i, "").replace(/\s+/g, " ").trim();
    if (name.length < 2 || name.length > 40 || name.split(" ").length > 4 || NOT_A_COMPANY.test(name)) continue;
    if (!out.some((other) => other.toLowerCase() === name.toLowerCase())) out.push(name);
  }
  return out.slice(0, most);
}

/** A price plan is not a product: "Standard Plans" says how a thing is sold, not what it is. */
const A_PLAN = /\b(plans?|tiers?|pricing)\b|^(free|starter|basic|pro|plus|premium|business|team|teams|enterprise|standard|scale|growth)$/i;
export const realProducts = <T extends { name?: string }>(products: T[] | undefined): T[] => (products ?? []).filter((item) => item?.name && !A_PLAN.test(item.name.trim()));

/** Letters and digits only, so a quote can be checked against the page whatever the quote marks and spacing. */
function bare(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/** The model's quotes, kept only where the words stand on the crawled page as written. */
export function verifiedQuotes(answer: ProfileAnswer["quotes"], blocks: string[]): KitQuote[] {
  const page = bare(blocks.join(" "));
  if (!page) return [];
  return asQuotes(answer).filter((quote) => {
    const words = bare(quote.text);
    return words.length >= 16 && page.includes(words);
  });
}

const words = { type: "string" } as const;
const PROFILE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "sellsTo", "category", "audience", "voice", "products", "buyers", "positioning", "problem", "edge", "claims", "proof", "customers", "quotes"],
  properties: {
    summary: words, sellsTo: { type: "string", enum: ["b2b", "b2c", "both"] }, category: words, audience: words, voice: words,
    products: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "detail", "price"], properties: { name: words, detail: words, price: words } } },
    buyers: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "detail", "share"], properties: { name: words, detail: words, share: { type: ["number", "null"] } } } },
    positioning: words, problem: words, edge: words,
    claims: { type: "array", items: words }, proof: { type: "array", items: words }, customers: { type: "array", items: words },
    quotes: { type: "array", items: { type: "object", additionalProperties: false, required: ["text", "name", "role", "company"], properties: { text: words, name: words, role: words, company: words } } },
  },
};

async function summarize(kit: BrandKit, notes: string, logoAlts: string[], quoteBlocks: string[] = []): Promise<void> {
  // What a company is and sells stands under every ad made for it, so the strongest reader goes first.
  const read = judgeReady() ? await askJudge({ role: "reader", system: PROFILE_PROMPT, text: notes, schema: PROFILE_SCHEMA, effort: "low", maxTokens: 6000 }, { timeoutMs: 45_000 }).catch(() => null) : null;
  const byClaude = Boolean(read?.value && /^claude/.test(read.by));
  const composed = read?.value ? { text: JSON.stringify(read.value), provider: byClaude ? "anthropic" as const : "gemini" as const } : await composeText(PROFILE_PROMPT, notes, { json: true, maxOutputTokens: 8192 }).catch(() => null);
  const text = composed?.text ?? null;
  if (!text || composed?.provider === "mock") {
    kit.business.customers = companyNames(logoAlts);
    return;
  }
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as ProfileAnswer;
    if (parsed.voice) kit.voice = parsed.voice.slice(0, 320);
    if (parsed.audience) kit.audience = parsed.audience.slice(0, 200);
    if (parsed.category) kit.category = parsed.category.slice(0, 120);
    if (parsed.claims?.length) kit.claims = parsed.claims.map(String).slice(0, 5);
    if (parsed.proof?.length) kit.proof = parsed.proof.map(String).slice(0, 5);
    kit.quotes = verifiedQuotes(parsed.quotes, quoteBlocks);
    const share = (value: unknown) => {
      const number = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
      return Number.isFinite(number) && number > 0 ? number : null;
    };
    kit.business = coerceBusiness({
      ...kit.business,
      summary: parsed.summary,
      sellsTo: parsed.sellsTo,
      products: realProducts(parsed.products),
      buyers: (parsed.buyers ?? []).map((item) => ({ ...item, share: share(item.share) })),
      positioning: parsed.positioning,
      problem: parsed.problem,
      edge: parsed.edge,
      // Someone who is quoted is a person, not a customer's name.
      customers: companyNames([...(parsed.customers ?? []).map(String), ...logoAlts].filter((name) => !(kit.quotes ?? []).some((quote) => quote.name && quote.name.toLowerCase() === String(name).toLowerCase()))),
    });
    kit.summaryProvider = composed?.provider === "anthropic" ? "anthropic" : "gemini";
    kit.notes.push(`The business profile was summarized by ${composed?.provider === "anthropic" ? "Claude" : composed?.provider === "openai" ? "Astra" : "Gemini"} from the crawled pages.`);
  } catch {
    kit.business.customers = companyNames(logoAlts);
  }
}

/** Crawl a public site in a headless browser and return a reviewable brand kit. */
/**
 * A page that is not the company's own: a bot check (Cloudflare and the like) or a domain parked for sale.
 * We report it and stop. We never try to get past a bot check.
 */
export function blockedPage(title: string, text: string, finalUrl: string, askedHost = ""): "challenge" | "parked" | null {
  const head = `${title}\n${text}`.slice(0, 4000);
  if (/^(just a moment|attention required|access denied|checking your browser|please wait)/i.test(title.trim())
    || /verify(ing)? you are (a )?human|checking (if the site connection is secure|your browser)|security service to protect (itself|against) (from )?(online attacks|malicious bots)|enable javascript and cookies to continue|cf-chl|challenges\.cloudflare\.com|ddos protection by/i.test(head)) return "challenge";
  let host = "";
  try { host = new URL(finalUrl).hostname; } catch { /* keep empty */ }
  // Landing on a domain marketplace counts only when the site sent us there.
  const sentAway = Boolean(askedHost) && host.replace(/^www\./, "") !== askedHost.replace(/^www\./, "");
  if ((sentAway && /(^|\.)(hugedomains|sedo|dan|afternic|godaddy|bodis|parkingcrew|above)\.com$/i.test(host))
    || /this domain (name )?(is|may be) for sale|buy this domain|domain is parked|hugedomains\.com/i.test(head)) return "parked";
  return null;
}

export async function* extractBrandKit(website: string, figmaUrl: string | null): AsyncGenerator<ExtractEvent> {
  const url = publicSiteUrl(website);
  if (!url) {
    yield { error: "Use a public http(s) website." };
    return;
  }
  yield { stage: "Opening the homepage" };
  // A serverless function has a hard time limit; extra pages are dropped before the summary is at risk.
  const started = Date.now();
  const elapsed = () => Date.now() - started;
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, userAgent: CHROME });
    await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 25000 });
    await settle(page, 9000);
    await dismissCookies(page);
    const blocked = blockedPage(
      await page.title().catch(() => ""),
      await page.evaluate(() => document.body?.innerText.slice(0, 4000) ?? "").catch(() => ""),
      page.url(),
      url.hostname,
    );
    if (blocked) {
      yield { error: blocked === "challenge"
        ? `${url.hostname} shows a bot check instead of its homepage, so we can't read it. Try another address for the same site, or fill in your brand by hand.`
        : `${url.hostname} looks like a parked domain, not a company site. Check the address.` };
      return;
    }
    yield { stage: "Reading color, type, and the logo" };
    const home = await readPage(page);
    const earlyName = brandName(home.title, url.hostname, home.siteName);
    const earlyLogo: KitLogo = {
      primary: home.logoSvg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(home.logoSvg)}` : home.logoUrl,
      light: home.design.logoLight,
      dark: home.design.logoDark,
      icon: home.icons[0] || null,
    };
    yield {
      found: {
        name: earlyName,
        logo: earlyLogo,
        colors: colorsOf(home),
        fonts: assignFonts(home.design.display, home.design.text, home.fontLinks),
        buttons: assignButtons(home.design.buttonFills),
      },
    };
    yield { stage: "Photographing the page" };
    // A page that never stops moving (a video, a canvas, an endless animation) can keep the browser from taking its picture.
    // Its animations are stopped for the shot, and a page that still cannot be photographed is read without one: the
    // pictures are only a style reference, and the brand's colours, type, logo and words do not need them.
    const shot = (more: Parameters<typeof page.screenshot>[0], timeout: number) => page.screenshot({ type: "jpeg", animations: "disabled", caret: "hide", timeout, ...more }).catch(() => null);
    const heroShot = await shot({ quality: 60 }, 15000);
    const scrollHeight = await page.evaluate(() => document.body.scrollHeight).catch(() => 0);
    // Only the top 1700px of the long shot is kept, so the browser never paints the whole page.
    const fullShot = heroShot ? (await shot({ quality: 40, fullPage: true, clip: { x: 0, y: 0, width: 1280, height: Math.max(800, Math.min(scrollHeight, 1700)) } }, 15000)) ?? heroShot : null;
    let productShot: Buffer | null = null;
    if (heroShot && scrollHeight > 1100) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.min(900, Math.round(scrollHeight * 0.35)));
      await page.waitForTimeout(300);
      productShot = await shot({ quality: 55 }, 10000);
    }
    const extraPages: { url: string; facts: PageFacts }[] = [];
    const nextUrls = pickPages(page.url(), home.links);
    if (nextUrls.length) yield { stage: "Opening pricing and product pages" };
    for (const next of nextUrls) {
      const left = 75000 - elapsed();
      if (left < 8000) break;
      try {
        await page.goto(next, { waitUntil: "domcontentloaded", timeout: Math.min(20000, left) });
        await page.waitForTimeout(700);
        extraPages.push({ url: page.url(), facts: await readPage(page) });
      } catch {
        // A missing pricing page does not drop the homepage kit.
      }
    }
    const designColors = colorsOf(home);
    const fallback = classifyPalette(home.colors).map((item) => ({
      hex: item.hex,
      role: item.role === "background" ? "background" as const : item.role === "text" ? "highlight" as const : "accent" as const,
      surface: item.role === "background" ? (item.hex.toLowerCase() > "#888888" ? "light" as const : "dark" as const) : null,
      textOn: item.role === "background" ? "#111111" : null,
      usage: item.role === "background" ? "page" as const : "cta" as const,
    }));
    const colors = designColors.length ? designColors : fallback;
    const headings = uniqueTexts([...home.headings, ...extraPages.flatMap((item) => item.facts.headings)]).slice(0, 8);
    // Some sites set their main button as a heading: it is the button all the same.
    const rawCtas = [...home.headings.filter((item) => asButton(item)), ...home.ctas, ...extraPages.flatMap((item) => item.facts.ctas)].filter((item) => !NOT_A_BUTTON.test(item.trim()));
    const preferred = rawCtas.filter((item) => /get started|start |sign up|book|try |contact|request|join|open |demo/i.test(item));
    const rest = rawCtas.filter((item) => !preferred.includes(item) && !/^(product|resources|customers|pricing|now|changelog|skip to content|login|log in|sign in|blog|about|company|careers)$/i.test(item.trim()));
    // The page's "buttons" also hold its menu and its price switch. Only what says what to do is kept.
    const ctas = uniqueTexts([...preferred, ...rest].flatMap((item) => asButton(item) ?? [])).slice(0, 6);
    const primaryLogo = home.logoSvg
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(home.logoSvg)}`
      : home.logoUrl;
    const screenshots: string[] = [];
    if (heroShot) screenshots.push(await jpegData(heroShot));
    if (productShot) screenshots.push(await jpegData(productShot));
    if (fullShot) screenshots.push(await jpegData(fullShot, 1700));
    yield {
      found: {
        visual: {
          kind: guessVisual(home.headings),
          notes: "Style reference from the homepage and product area. The ad visual is generated from this, not pasted in.",
          references: screenshots.slice(0, 3),
        },
      },
    };
    const name = earlyName;
    // The line a site opens with, never the button under it.
    const tagline = home.headings.find((item) => !asButton(item) && item.trim().split(/\s+/).length >= 2) || home.description.slice(0, 180);
    const fonts = assignFonts(home.design.display, home.design.text, [...home.fontLinks, ...extraPages.flatMap((item) => item.facts.fontLinks)]);
    const buttons = assignButtons(home.design.buttonFills);
    const kit: BrandKit = {
      ...blankKitFields(),
      brandId: url.hostname.replace(/^www\./, ""),
      name,
      website: url.toString(),
      figmaUrl,
      colors,
      fonts,
      buttons,
      logo: await withLogoVersions({
        primary: primaryLogo,
        light: home.design.logoLight,
        dark: home.design.logoDark,
        icon: home.icons[0] || null,
      }),
      paint: readPaint(home.paints),
      visual: {
        kind: guessVisual(headings),
        notes: "Style reference from the homepage and product area. The ad visual is generated from this, not pasted in.",
        references: screenshots.slice(0, 3),
      },
      headlines: headings,
      tagline,
      ctas,
      pages: [url.toString(), ...extraPages.map((item) => item.url)],
      voice: home.paragraphs[0] || home.description.slice(0, 280) || tagline,
      summaryProvider: "extracted",
      source: "extracted",
      notes: [
        primaryLogo ? "Primary logo from the header." : "No header logo was found. Upload one.",
        colors.some((item) => item.role === "background") ? "Background colors come from page and section surfaces, with the text color on each." : "No surface color was readable.",
        buttons.length ? "Buttons were read from call-to-action elements." : "No button style was readable.",
      ],
    };
    const logoAlts = Array.from(new Set([...home.customerLogos, ...extraPages.flatMap((item) => item.facts.customerLogos)])).filter((alt) => alt.toLowerCase() !== kit.name.toLowerCase()).slice(0, 16);
    const quoteBlocks = Array.from(new Set([...home.quoteBlocks, ...extraPages.flatMap((item) => item.facts.quoteBlocks)])).slice(0, 12);
    const corpus = [
      `Title: ${home.title}`,
      `Description: ${home.description}`,
      `Headlines: ${headings.join(" | ")}`,
      `Paragraphs: ${[...home.paragraphs, ...extraPages.flatMap((item) => item.facts.paragraphs)].slice(0, 8).join(" | ")}`,
      `CTAs: ${ctas.join(" | ")}`,
      `Prices and plans: ${extraPages.filter((item) => /pricing/i.test(item.url)).flatMap((item) => [...item.facts.headings, ...item.facts.paragraphs]).slice(0, 10).join(" | ")}`,
      `Customer logos on the page: ${companyNames(logoAlts).join(", ")}`,
      `Customer quotes on the pages: ${quoteBlocks.map((item) => `[${item}]`).join(" ")}`,
      `Other pages read: ${extraPages.map((item) => item.url).join(", ")}`,
    ].join("\n");
    yield { stage: "Working out what you sell and to whom" };
    await summarize(kit, corpus, logoAlts, quoteBlocks);
    if (home.headings.length === 0 && home.colors.length < 3) {
      kit.notes.unshift("The site returned almost no page content. It may be parked, blocked, or still loading.");
    }
    if (kit.summaryProvider === "extracted") {
      kit.claims = headings.slice(0, 4);
      kit.notes.push("Voice is a line from the site. A model summary needs GEMINI_API_KEY.");
    }
    yield { kit };
  } finally {
    await browser.close().catch(() => undefined);
  }
}

/** Only the look of the homepage: its colors, how it paints them, its buttons and logo. Quick, and asks no model. */
export async function readSiteLook(website: string, logo: KitLogo | null): Promise<SiteLook | null> {
  const url = publicSiteUrl(website);
  if (!url) return null;
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, userAgent: CHROME });
    await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 25000 });
    await settle(page, 9000);
    await dismissCookies(page);
    const text = await page.evaluate(() => document.body?.innerText.slice(0, 4000) ?? "").catch(() => "");
    if (blockedPage(await page.title().catch(() => ""), text, page.url(), url.hostname)) return null;
    const home = await readPage(page);
    // The logo the kit already has stays; it only gets its versions for dark and light grounds.
    const own: KitLogo = logo?.primary || logo?.icon ? logo : {
      primary: home.logoSvg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(home.logoSvg)}` : home.logoUrl,
      light: null,
      dark: null,
      icon: home.icons[0] || null,
    };
    return { colors: colorsOf(home), buttons: assignButtons(home.design.buttonFills), logo: await withLogoVersions(own), paint: readPaint(home.paints) };
  } finally {
    await browser.close().catch(() => undefined);
  }
}

export async function extractBrandKitOnce(website: string, figmaUrl: string | null): Promise<BrandKit> {
  let kit: BrandKit | null = null;
  let error = "";
  for await (const event of extractBrandKit(website, figmaUrl)) {
    if ("kit" in event) kit = event.kit;
    if ("error" in event) error = event.error;
  }
  if (kit) return kit;
  if (error) throw new Error(error);
  return mockKit(website, figmaUrl);
}
