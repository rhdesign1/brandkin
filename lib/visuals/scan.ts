import { createHash } from "node:crypto";
import sharp from "sharp";
import { ownerPrefix } from "@/lib/brand-assets";
import { CHROME, dismissCookies, sameSite, settle } from "@/lib/generate/extract";
import { publicSiteUrl } from "@/lib/generate/scrape";
import type { BrandAsset } from "@/lib/generate/types";
import { saveLocalMedia, saveRemoteMedia } from "@/lib/media";
import { launchBrowser } from "@/lib/render/browser";
import { supabaseConfigured } from "@/lib/auth";
import { classifyVisuals, type Reading } from "@/lib/visuals/classify";
import { alike, shortlist, type Found } from "@/lib/visuals/shortlist";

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
  const chrome = (node) => Boolean(node.closest("header, nav, footer, [role='navigation'], [role='banner'], [role='contentinfo']"));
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
    if (!match || match[1].startsWith("data:")) continue;
    found.push({ url: abs(match[1]), alt: "", width: 0, height: 0, ...place(node), chrome: chrome(node), from: "background" });
  }
  const links = Array.from(document.querySelectorAll("a[href]")).map((link) => abs(link.getAttribute("href"))).filter(Boolean);
  return { found: found.filter((item) => item.url), links: Array.from(new Set(links)).slice(0, 400) };
})()`;

const WORTH_OPENING = /\/(products?|features?|platform|solutions?|use-cases?|how-it-works|tour|overview|why[-a-z]*|integrations|customers|shop|store)(\/|$|\?)/i;
const NOT_WORTH_OPENING = /\/(blog|news|press|careers?|jobs|legal|privacy|terms|login|sign-?in|sign-?up|register|docs?|help|support|changelog|status|cart|checkout|account)(\/|$|\?)/i;

/** The pages besides the homepage where a company shows its product. */
export function productPages(home: string, links: string[], most = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const base = home.split("#")[0].replace(/\/$/, "");
  for (const href of links) {
    const clean = href.split("#")[0].split("?")[0].replace(/\/$/, "");
    if (!sameSite(home, clean) || clean === base || seen.has(clean) || !WORTH_OPENING.test(`${clean}/`) || NOT_WORTH_OPENING.test(`${clean}/`)) continue;
    seen.add(clean);
    out.push(clean);
  }
  // The pages nearest the top of the site first: "/features" before "/features/reports/export".
  return out.sort((a, b) => a.split("/").length - b.split("/").length).slice(0, most);
}

type Fetched = { found: Found; bytes: Buffer; small: Buffer; width: number; height: number; hash: string };

/** One picture, brought to what is kept and what the reader is shown. Null when it is not a still picture of a fair size. */
async function fetchPicture(found: Found, referer: string): Promise<Fetched | null> {
  const url = publicSiteUrl(found.url);
  if (!url) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000), redirect: "follow", headers: { "User-Agent": CHROME, Referer: referer, Accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5" } }).catch(() => null);
  const type = response?.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!response?.ok || !/^image\/(png|jpeg|webp|avif)$/.test(type) || Number(response.headers.get("content-length") ?? 0) > 12_000_000) return null;
  const raw = Buffer.from(await response.arrayBuffer());
  if (raw.byteLength > 12_000_000) return null;
  try {
    const meta = await sharp(raw).metadata();
    const [width, height] = [meta.width ?? 0, meta.height ?? 0];
    // An animation is not a picture for an ad, and a file can be smaller than the page made it look.
    if ((meta.pages ?? 1) > 1 || Math.min(width, height) < 400 || Math.max(width, height) / Math.min(width, height) > 4) return null;
    const kept = await sharp(raw).rotate().resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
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

/** Reads a site's pictures and keeps the ones an ad could show, at most `most`. Files go under the person's own folder. */
export async function scanVisuals(website: string, userId: string, about: { company: string; summary: string }, most = 12): Promise<ScanResult> {
  const home = publicSiteUrl(website);
  if (!home) throw new Error("Use a public http(s) website.");
  const started = Date.now();
  const all: Found[] = [];
  const pages: string[] = [];
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, userAgent: CHROME });
    const read = async (url: string, index: number, budget: number) => {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: budget });
      await settle(page, index ? 3500 : 8000);
      if (!index) await dismissCookies(page);
      const got = (await page.evaluate(COLLECT)) as { found: Omit<Found, "page">[]; links: string[] };
      pages.push(page.url());
      all.push(...got.found.map((item) => ({ ...item, page: index })));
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

  const picked = shortlist(all, 34);
  const fetched: Fetched[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < picked.length) {
      const item = picked[next++];
      const got = await fetchPicture(item, home.origin);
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
      source: "website", sourceUrl: item.found.url.slice(0, 600), verified: false,
      ...(reading.feature ? { feature: reading.feature } : {}), tone: reading.tone, ...(reading.bakedText ? { bakedText: true } : {}), quality: reading.quality,
    });
  }
  return {
    assets, seen: all.length, looked: shown.length, pages, usd, by, problem,
    readings: shown.map((item, at) => ({ url: item.found.url, kind: readings[at]?.kind ?? "unread", quality: readings[at]?.quality ?? 0, title: readings[at]?.title ?? "" })),
  };
}
