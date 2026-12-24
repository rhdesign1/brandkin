"use client";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { AdFace, type AdFaceProps } from "@/components/ad-face";
import { faceFits, familyNames, fontUrls } from "@/lib/generate/font-face";

/*
 * An ad as a PNG at its real size. The same AdFace that is on screen is laid out off screen, its styles are written into the
 * markup, its pictures and fonts are put inside it, and the browser draws that onto a canvas. So the file is what the person sees.
 */

const XHTML = "http://www.w3.org/1999/xhtml";
/** Logical twins of width, margin and the like: the same values again, which would win over the ones set here. */
const LOGICAL = /(^|-)(inline|block)(-|$)/;
const MOVING = /^(animation|transition|cursor|pointer-events|user-select|will-change)/;

const beat = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function dataUrl(response: Response): Promise<string> {
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** One export asks for the same picture and fonts for every size, so each is read once. */
type Read = (url: string) => Promise<string>;

function reader(): Read {
  const seen = new Map<string, Promise<string>>();
  return (url) => {
    const known = seen.get(url);
    if (known) return known;
    const read = (async () => {
      if (url.startsWith("data:")) return url;
      // "reload": a copy the page cached for its <img> may lack the header that allows reading it.
      const direct = await fetch(url, { cache: "reload" }).catch(() => null);
      if (direct?.ok) return dataUrl(direct);
      const through = await fetch(`/api/generate/picture?url=${encodeURIComponent(url)}`).catch(() => null);
      if (through?.ok) return dataUrl(through);
      throw new Error(`Could not read ${url.slice(0, 120)}`);
    })();
    seen.set(url, read);
    return read;
  };
}

type Face = { rule: CSSFontFaceRule; base: string };

function facesIn(rules: CSSRuleList, base: string): Face[] {
  return [...rules].flatMap((rule): Face[] => {
    if (rule instanceof CSSFontFaceRule) return [{ rule, base }];
    if (rule instanceof CSSImportRule) {
      try {
        return rule.styleSheet ? facesIn(rule.styleSheet.cssRules, rule.styleSheet.href ?? base) : [];
      } catch {
        return [];
      }
    }
    return "cssRules" in rule ? facesIn((rule as CSSGroupingRule).cssRules, base) : [];
  });
}

/** Every @font-face of the page. A stylesheet from another site hides its rules, so it is read again as text. */
async function pageFaces(): Promise<Face[]> {
  const sheets = await Promise.all([...document.styleSheets].map(async (sheet) => {
    const base = sheet.href ?? document.baseURI;
    try {
      return facesIn(sheet.cssRules, base);
    } catch {
      const response = sheet.href ? await fetch(sheet.href).catch(() => null) : null;
      if (!response?.ok) return [];
      const copy = new CSSStyleSheet();
      copy.replaceSync(await response.text());
      return facesIn(copy.cssRules, base);
    }
  }));
  return sheets.flat();
}

/** The @font-face rules this ad needs, with the font files inside them. */
async function fontCss(host: HTMLElement, faces: Face[], read: Read): Promise<string> {
  const loaded = new Set([...document.fonts].filter((font) => font.status === "loaded").flatMap((font) => familyNames(font.family)));
  const uses = [...host.querySelectorAll("*")].flatMap((element) => {
    const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent ?? "").join("");
    if (!text.trim()) return [];
    const style = getComputedStyle(element);
    return [{ families: familyNames(style.fontFamily), weight: Number(style.fontWeight) || 400, text: style.textTransform === "uppercase" ? text + text.toUpperCase() : text }];
  });
  const css = await Promise.all(faces.map(async ({ rule, base }) => {
    const get = (name: string) => rule.style.getPropertyValue(name);
    const [family] = familyNames(get("font-family"));
    if (!family || !loaded.has(family)) return "";
    if (!uses.some((use) => use.families.includes(family) && faceFits(use, { weight: get("font-weight"), unicodeRange: get("unicode-range") }))) return "";
    const descriptors = ["font-weight", "font-style", "font-stretch", "unicode-range"].filter((name) => get(name)).map((name) => `${name}:${get(name)}`);
    for (const url of fontUrls(get("src"))) {
      const data = await read(new URL(url, base).href).catch(() => null);
      if (data) return `@font-face{font-family:"${family}";${descriptors.join(";")};src:url("${data}")}`;
    }
    return "";
  }));
  return css.join("");
}

/** The element with every style it ends up with written on it, so it looks the same without the page's stylesheets. */
function frozen(element: Element): Element {
  const copy = element.cloneNode(false) as HTMLElement;
  copy.removeAttribute("class");
  const style = getComputedStyle(element);
  const set: string[] = [];
  for (const name of style) {
    if (!LOGICAL.test(name) && !MOVING.test(name)) set.push(`${name}:${style.getPropertyValue(name)}`);
  }
  // Browsers report a clamped box under another name, which would lose its "…".
  if (style.webkitLineClamp && style.webkitLineClamp !== "none") set.push("display:-webkit-box");
  // Widths are reported rounded; a hair less than the text needs would push its last word to a new line.
  const holdsText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
  const width = Number.parseFloat(style.width);
  if (holdsText && Number.isFinite(width)) set.push(`width:${width + 0.1}px`);
  copy.setAttribute("style", set.join(";"));
  if (element instanceof SVGElement) {
    for (const child of element.childNodes) copy.append(child.cloneNode(true));
    return copy;
  }
  for (const child of element.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) copy.append(child.cloneNode());
    else if (child instanceof Element) copy.append(frozen(child));
  }
  return copy;
}

async function settled(host: HTMLElement) {
  await Promise.all([...host.querySelectorAll("img")].map((image) => image.complete ? null : new Promise((resolve) => {
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", resolve, { once: true });
  })));
  await document.fonts.ready;
}

async function paint(markup: string, width: number, height: number): Promise<Blob> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  // Safari calls the picture ready before the pictures and fonts inside it are, so it is drawn again a few times.
  const passes = /^((?!chrome|chromium|android|firefox).)*safari/i.test(navigator.userAgent) ? 5 : 1;
  for (let pass = 0; pass < passes; pass += 1) {
    if (pass) await beat(150);
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"));
}

/** The ad in each size, one after the other. Throws when a picture the ad shows cannot be put into the file. */
export async function* adPngs<Size extends { width: number; height: number }>(ad: Omit<AdFaceProps, "ratio">, sizes: Size[]): AsyncGenerator<{ size: Size; blob: Blob }> {
  const read = reader();
  let faces: Promise<Face[]> | null = null;
  for (const size of sizes) {
    const { width, height } = size;
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.inert = true;
    host.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:${height}px;overflow:hidden;container-type:size`;
    document.body.append(host);
    const root = createRoot(host);
    try {
      flushSync(() => root.render(<AdFace {...ad} ratio={width / height} />));
      await settled(host);
      faces ??= pageFaces();
      const css = await fontCss(host, await faces, read);
      const copy = frozen(host) as HTMLElement;
      const shown = [...host.querySelectorAll("img")];
      await Promise.all([...copy.querySelectorAll("img")].map(async (image, index) => {
        // A picture that is broken on the page too is left out.
        if (!shown[index].naturalWidth) return image.remove();
        image.setAttribute("src", await read(shown[index].currentSrc || shown[index].src));
      }));
      copy.style.position = "relative";
      copy.style.left = "0";
      copy.setAttribute("xmlns", XHTML);
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><style>${css}</style></defs><foreignObject x="0" y="0" width="${width}" height="${height}">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
      yield { size, blob: await paint(markup, width, height) };
    } finally {
      root.unmount();
      host.remove();
    }
  }
}
