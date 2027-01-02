import { createHash } from "node:crypto";
import sharp from "sharp";
import { ownerPrefix } from "@/lib/brand-assets";
import { CHROME, dismissCookies, settle } from "@/lib/generate/extract";
import { publicSiteUrl } from "@/lib/generate/scrape";
import type { BrandAsset } from "@/lib/generate/types";
import { saveLocalMedia, saveRemoteMedia } from "@/lib/media";
import { launchBrowser } from "@/lib/render/browser";
import { supabaseConfigured } from "@/lib/auth";
import { classifyVisuals, type Reading } from "@/lib/visuals/classify";
import { alike, largerOf, shortlist, type Found } from "@/lib/visuals/shortlist";

/*
 * The pictures of a company's own site that its ads could show: product screens, product photos, the brand's own scenes
 * and drawings. Found on the homepage and the product pages, sorted without a model first, then looked at by one. What
 * comes out waits for the person's yes; nothing here is shown in an ad by itself.
 */

/** Runs in the page as text, so no helper of the bundler is needed there. It scrolls once to the foot, so pictures that load late are there. */
const COLLECT = `(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const total = Math.min(document.documentElement.scrollHeight, 14000);
  for (let y = 0; y < total; y += 900) { window.scrollTo(0, y); await sleep(130); }
  window.scrollTo(0, 0);
  await sleep(120);
  const abs = (value) => { try { return new URL(value, location.href).toString(); } catch { return ""; } };
  const chrome = (node) => {
    if (node.closest("nav, footer, [role='navigation'], [role='contentinfo']")) return true;
    // Many sites put their whole first screen in a header; only a low bar of one is the menu.
    const head = node.closest("header, [role='banner']");
    return Boolean(head && head.getBoundingClientRect().height < 220);
  };
  const place = (node) => { const box = node.getBoundingClientRect(); return { shownWidth: Math.round(box.width), shownHeight: Math.round(box.height), top: Math.round(box.top + window.scrollY) }; };
  const found = [];
  for (const image of document.images) {
    const src = image.currentSrc || image.src;
    if (!src || src.startsWith("data:")) continue;
    found.push({ url: abs(src), alt: (image.alt || "").slice(0, 120), width: image.naturalWidth, height: image.naturalHeight, ...place(image), chrome: chrome(image), from: "img" });
  }
  for (const video of document.querySelectorAll("video[poster]")) found.push({ url: abs(video.getAttribute("poster")), alt: "", width: 0, height: 0, ...place(video), chrome: chrome(video), from: "video" });
  const og = document.querySelector('meta[property="og:image"]');
  if (og && og.getAttribute("content")) found.push({ url: abs(og.getAttribute("content")), alt: "", width: 0, height: 0, shownWidth: 1200, shownHeight: 630, top: 0, chrome: false, from: "og" });
  let looked = 0;
  for (const node of document.querySelectorAll("section, div, figure, a")) {
    looked += 1;
    if (looked > 5000) break;
    const box = node.getBoundingClientRect();
    if (box.width < 300 || box.height < 200) continue;
    const paint = getComputedStyle(node).backgroundImage;
    if (!paint || paint === "none" || paint.indexOf("url(") < 0) continue;
    const match = paint.match(/url\\(["']?([^"')]+)["']?\\)/);
    if (!match || match[1].startsWith("data:") || match[1].startsWith("#") || /(%23|#)[\\w-]*$/.test(match[1])) continue;
    found.push({ url: abs(match[1]), alt: "", width: 0, height: 0, ...place(node), chrome: chrome(node), from: "background" });
  }
  const links = Array.from(document.querySelectorAll("a[href]")).map((link) => abs(link.getAttribute("href"))).filter(Boolean);
  return { found: found.filter((item) => item.url), links: Array.from(new Set(links)).slice(0, 400) };
})()`;

/**
 * Marks the parts of the page that look like a product screen built in HTML: a framed surface of a fair size with many
 * small parts, no headline of its own and no picture filling it. Each gets a number; the reader later says what it is.
 * Bars that stay in place while the page scrolls are hidden first, so none lies over a part when it is photographed.
 */
const MARK = `(() => {
  let seen = 0;
  for (const node of document.querySelectorAll("body *")) {
    seen += 1;
    if (seen > 4000) break;
    const position = getComputedStyle(node).position;
    if (position === "fixed" || position === "sticky") node.style.setProperty("visibility", "hidden", "important");
  }
  const page = getComputedStyle(document.body).backgroundColor;
  const chrome = (node) => Boolean(node.closest("nav, footer, [role='navigation'], [role='contentinfo']"));
  const found = [];
  let looked = 0;
  for (const node of document.querySelectorAll("div, section, figure, article, li, a")) {
    looked += 1;
    if (looked > 6000) break;
    const box = node.getBoundingClientRect();
    if (box.width < 420 || box.width > 1240 || box.height < 260 || box.height > 1000 || chrome(node)) continue;
    const style = getComputedStyle(node);
    if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) < 0.9) continue;
    const round = parseFloat(style.borderTopLeftRadius) || 0;
    const ground = style.backgroundColor;
    const framed = round >= 6 && (style.boxShadow !== "none" || parseFloat(style.borderTopWidth) > 0 || (ground !== "rgba(0, 0, 0, 0)" && ground !== page));
    if (!framed || node.querySelectorAll("*").length < 14) continue;
    let media = 0;
    for (const inner of node.querySelectorAll("img, video, canvas, iframe")) { const b = inner.getBoundingClientRect(); media = Math.max(media, b.width * b.height); }
    if (media > box.width * box.height * 0.5) continue;
    let headline = false;
    let texts = 0;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text && texts < 300; text = walker.nextNode()) {
      if (text.textContent.trim().length < 3 || !text.parentElement) continue;
      texts += 1;
      if (parseFloat(getComputedStyle(text.parentElement).fontSize) >= 30) { headline = true; break; }
    }
    if (headline || texts < 4) continue;
    found.push({ node, area: box.width * box.height, width: Math.round(box.width), height: Math.round(box.height), top: Math.round(box.top + window.scrollY) });
  }
  // The screen itself, not the card it sits in: a part that holds a large part of the same kind gives way to it.
  const inner = found.filter((item) => !found.some((other) => other !== item && item.node.contains(other.node) && other.area >= item.area * 0.4));
  const outer = inner.filter((item) => !inner.some((other) => other !== item && other.node.contains(item.node)));
  return outer.sort((a, b) => b.area - a.area).slice(0, 6).map((item, at) => {
    item.node.setAttribute("data-adkin-part", String(at));
    return { at, width: item.width, height: item.height, top: item.top };
  });
})()`;

const WORTH_OPENING = /\/(products?|features?|platform|solutions?|use-cases?|how-it-works|tour|overview|why[-a-z]*|shop|store)(\/|$|\?)/i;
const NOT_WORTH_OPENING = /\/(blog|news|press|media[-a-z]*|careers?|jobs|legal|privacy|terms[-a-z]*|security|login|sign-?in|sign-?up|register|docs?|help|support|faq|changelog|status|cart|checkout|account|contact[-a-z]*|about[-a-z]*|company|team|pricing|plans|downloads?|partners?|affiliates?|community|events?|webinars?|resources?|guides?|academy|learn|api|developers?|integrations?|customers?|case-stud[a-z]*|stories|compare|alternatives?|vs)(\/|$|\?)/i;

const bare = (host: string) => host.toLowerCase().replace(/^www\./, "");

/** The pages besides the homepage where a company shows its product: the ones named for it first, then its shop, then what else its menu leads to. */
export function productPages(home: string, links: string[], most = 4): string[] {
  const base = home.split("#")[0].split("?")[0].replace(/\/$/, "");
  let site = "";
  try { site = bare(new URL(home).hostname); } catch { return []; }
  const named: string[] = [];
  const shops: string[] = [];
  const others: string[] = [];
  const seen = new Set<string>([base]);
  for (const href of links) {
    const clean = href.split("#")[0].split("?")[0].replace(/\/$/, "");
    let url: URL;
    try { url = new URL(clean); } catch { continue; }
    if (seen.has(clean) || !/^https?:$/.test(url.protocol)) continue;
    seen.add(clean);
    const host = bare(url.hostname);
    // A shop on its own address is where a maker of things shows them.
    if (host !== site) { if ((host === `shop.${site}` || host === `store.${site}`) && url.pathname.length <= 1) shops.push(clean); continue; }
    if (NOT_WORTH_OPENING.test(`${url.pathname}/`)) continue;
    if (WORTH_OPENING.test(`${url.pathname}/`)) named.push(clean);
    else if (url.pathname.split("/").filter(Boolean).length === 1) others.push(clean);
  }
  // The pages nearest the top of the site first: "/features" before "/features/reports/export".
  const depth = (address: string) => address.split("/").length;
  return [...named.sort((a, b) => depth(a) - depth(b)), ...shops, ...others].slice(0, most);
}

type Fetched = { found: Found; bytes: Buffer; small: Buffer; width: number; height: number; hash: string };

async function download(address: string, referer: string): Promise<Buffer | null> {
  const url = publicSiteUrl(address);
  if (!url) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000), redirect: "follow", headers: { "User-Agent": CHROME, Referer: referer, Accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5" } }).catch(() => null);
  const type = response?.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!response?.ok || !/^image\/(png|jpeg|webp|avif)$/.test(type) || Number(response.headers.get("content-length") ?? 0) > 12_000_000) return null;
  const raw = Buffer.from(await response.arrayBuffer());
  return raw.byteLength > 12_000_000 ? null : raw;
}

/** One picture, brought to what is kept and what the reader is shown. Null when it is not a still picture of a fair size. */
async function fetchPicture(found: Found, referer: string, parts: Map<string, Buffer>): Promise<Fetched | null> {
  let raw = parts.get(found.url) ?? null;
  // The file the page's small version was cut from, where the site keeps one; else the version the page showed.
  for (const address of raw ? [] : [...largerOf(found.url).slice(0, 2), found.url]) {
    raw = await download(address, referer);
    if (raw) break;
  }
  if (!raw) return null;
  try {
    const meta = await sharp(raw).metadata();
    const [width, height] = [meta.width ?? 0, meta.height ?? 0];
    // An animation is not a picture for an ad, and a file can be smaller than the page made it look.
    if ((meta.pages ?? 1) > 1 || Math.min(width, height) < 400 || Math.max(width, height) / Math.min(width, height) > 4) return null;
    const kept = await sharp(raw).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
    // The reader sees it on white: a picture with no ground of its own would turn black as a JPEG.
    const small = await sharp(raw).rotate().resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 72 }).toBuffer();
    const fields = await sharp(raw).rotate().flatten({ background: "#ffffff" }).greyscale().resize(8, 8, { fit: "fill" }).raw().toBuffer();
    const mean = fields.reduce((sum, value) => sum + value, 0) / fields.length;
    return { found, bytes: kept.data, small, width: kept.info.width, height: kept.info.height, hash: Array.from(fields, (value) => (value > mean ? "1" : "0")).join("") };
  } catch {
    return null;
  }
}

export type ScanResult = {
  /** The pictures worth keeping, the best first. Each waits for the person's yes. */
  assets: BrandAsset[];
  /** How many pictures the pages held, how many were worth a look, and how many the reader kept. */
  seen: number;
  looked: number;
  pages: string[];
  usd: number;
  by: string | null;
  /** What the reader made of each picture it was shown, for whoever checks its judgement. */
  readings: { url: string; kind: string; quality: number; title: string }[];
  problem: string | null;
};

const KIND: Partial<Record<Reading["kind"], BrandAsset["kind"]>> = { product_ui: "screenshot", product_photo: "photo", hero_photo: "photo", illustration: "illustration" };

/** Every picture the homepage and the product pages hold, as the pages showed them, and photographs of the parts that look like product screens. */
export async function collect(home: URL): Promise<{ all: Found[]; pages: string[]; parts: Map<string, Buffer> }> {
  const started = Date.now();
  const all: Found[] = [];
  const pages: string[] = [];
  const parts = new Map<string, Buffer>();
  const browser = await launchBrowser();
  try {
    // Twice the pixels: the page then serves its sharper files, and a photographed part is sharp enough for an ad.
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, userAgent: CHROME });
    const read = async (url: string, index: number, budget: number) => {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: budget });
      await settle(page, index ? 3500 : 8000);
      if (!index) await dismissCookies(page);
      const got = (await page.evaluate(COLLECT)) as { found: Omit<Found, "page">[]; links: string[] };
      pages.push(page.url());
      all.push(...got.found.map((item) => ({ ...item, page: index })));
      // The homepage and the first product pages are where a company shows its product at work.
      if (index <= 2 && parts.size < 12 && Date.now() - started < 60_000) {
        const marked = ((await page.evaluate(MARK).catch(() => [])) as { at: number; width: number; height: number; top: number }[]).slice(0, 12 - parts.size);
        for (const part of marked) {
          const shot = await page.locator(`[data-adkin-part="${part.at}"]`).screenshot({ type: "png", animations: "disabled", timeout: 5000 }).catch(() => null);
          if (!shot) continue;
          const name = `capture:${index}:${part.at}`;
          parts.set(name, shot);
          all.push({ url: name, alt: "", width: part.width * 2, height: part.height * 2, shownWidth: part.width, shownHeight: part.height, top: part.top, page: index, chrome: false, from: "capture" });
        }
      }
      return got.links;
    };
    const links = await read(home.toString(), 0, 25_000);
    for (const [at, next] of productPages(page.url(), links).entries()) {
      // The crawl leaves time for fetching the pictures and for the reader.
      if (Date.now() - started > 55_000) break;
      await read(next, at + 1, 15_000).catch(() => undefined);
    }
  } finally {
    await browser.close().catch(() => undefined);
  }
  return { all, pages, parts };
}

/** Reads a site's pictures and keeps the ones an ad could show, at most `most`. Files go under the person's own folder. */
export async function scanVisuals(website: string, userId: string, about: { company: string; summary: string }, most = 12): Promise<ScanResult> {
  const home = publicSiteUrl(website);
  if (!home) throw new Error("Use a public http(s) website.");
  const { all, pages, parts } = await collect(home);

  const picked = shortlist(all, 34);
  const fetched: Fetched[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < picked.length) {
      const item = picked[next++];
      const got = await fetchPicture(item, home.origin, parts);
      // The same shot under two addresses is one picture.
      if (got && !fetched.some((other) => alike(other.hash, got.hash))) fetched.push(got);
    }
  }));
  const shown = fetched.slice(0, 28);
  const { readings, usd, by, problem } = await classifyVisuals(shown.map((item) => item.small), about.company, about.summary);

  const kept = shown
    .map((item, at) => ({ item, reading: readings[at] }))
    .filter((pair): pair is { item: Fetched; reading: Reading } => Boolean(pair.reading && KIND[pair.reading.kind] && pair.reading.quality >= 6))
    .sort((a, b) => b.reading.quality - a.reading.quality)
    .slice(0, most);
  const addedAt = new Date().toISOString();
  const assets: BrandAsset[] = [];
  for (const { item, reading } of kept) {
    const kind = KIND[reading.kind]!;
    // The same picture read twice keeps one file.
    const key = `${ownerPrefix(userId)}${kind}-web-${createHash("sha1").update(item.bytes).digest("hex").slice(0, 20)}.webp`;
    await (supabaseConfigured() ? saveRemoteMedia(key, item.bytes) : saveLocalMedia(key, item.bytes));
    assets.push({
      key, kind, name: reading.title || "Picture from the site", mime: "image/webp", size: item.bytes.byteLength, addedAt,
      label: reading.title, width: item.width, height: item.height, ...(reading.focus ? { focus: reading.focus } : {}),
      source: "website", ...(item.found.from === "capture" ? {} : { sourceUrl: item.found.url.slice(0, 600) }), verified: false,
      ...(reading.feature ? { feature: reading.feature } : {}), tone: reading.tone, ...(reading.bakedText ? { bakedText: true } : {}), quality: reading.quality,
    });
  }
  return {
    assets, seen: all.length, looked: shown.length, pages, usd, by, problem,
    readings: shown.map((item, at) => ({ url: item.found.url, kind: readings[at]?.kind ?? "unread", quality: readings[at]?.quality ?? 0, title: readings[at]?.title ?? "" })),
  };
}
