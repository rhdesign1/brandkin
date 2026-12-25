/*
 * Which pictures of a company's site are worth a look at all. No model is asked here: icons, logos, thumbnails, slivers
 * and copies of one picture in several sizes are sorted out by what the page itself says about them.
 */

/** One picture as a page showed it. Sizes are in pixels; a natural size of 0 means the page did not say. */
export type Found = {
  url: string;
  alt: string;
  /** The file's own size. */
  width: number;
  height: number;
  /** The size it was shown at. */
  shownWidth: number;
  shownHeight: number;
  /** How far down the page it stood. */
  top: number;
  /** 0 is the homepage. */
  page: number;
  /** In the page's header, navigation or footer. */
  chrome: boolean;
  from: "img" | "video" | "og" | "background";
};

const SMALLEST = 400;
const WIDEST = 4;
const NOT_A_PICTURE = /favicon|sprite|icon[-_./]|[-_/]icons?[-_/]|avatar|emoji|badge|pixel|tracking|spacer|placeholder|loader|spinner|flag[-_/]|[-_/]logos?[-_/.]|logo[-_.]|app-?store|google-?play|captcha/i;
const NOT_A_FORMAT = /\.(svg|gif|ico|cur)(\?|#|$)/i;

/** One picture under all the addresses a site serves it at: without the size its CDN was asked for. */
export function sameFile(url: string): string {
  try {
    const parsed = new URL(url);
    // Next.js and others wrap the real file in an address of their own.
    const inner = parsed.searchParams.get("url") ?? parsed.searchParams.get("src");
    if (inner && /^(https?:)?\/\//.test(inner)) return sameFile(inner.startsWith("//") ? `https:${inner}` : inner);
    if (inner?.startsWith("/")) return sameFile(new URL(inner, parsed.origin).toString());
    const path = parsed.pathname
      // Webflow's "-p-800", WordPress's "-1024x768", a "@2x".
      .replace(/-p-\d+(?=\.[a-z0-9]+$)/i, "")
      .replace(/-\d{2,4}x\d{2,4}(?=\.[a-z0-9]+$)/i, "")
      .replace(/@\dx(?=\.[a-z0-9]+$)/i, "");
    return `${parsed.hostname.toLowerCase()}${path}`.toLowerCase();
  } catch {
    return url;
  }
}

/** Why a picture is not worth a look, or null when it is. */
export function unfit(item: Found): string | null {
  if (!/^https?:\/\//i.test(item.url)) return "not a web address";
  if (NOT_A_FORMAT.test(item.url)) return "a drawing, an animation or an icon file";
  if (NOT_A_PICTURE.test(`${item.url} ${item.alt}`)) return "named like an icon, a logo or a badge";
  if (item.chrome) return "part of the menu or the footer";
  const known = item.width > 0 && item.height > 0;
  const [w, h] = known ? [item.width, item.height] : [item.shownWidth, item.shownHeight];
  if (Math.min(w, h) < (known ? SMALLEST : 300)) return "too small";
  if (Math.max(w, h) / Math.max(1, Math.min(w, h)) > WIDEST) return "too long and thin";
  // A large file shown as a thumbnail is a thumbnail: a card of a blog post, a face in a row.
  if (item.from === "img" && item.shownWidth > 0 && Math.min(item.shownWidth, item.shownHeight) < 120) return "shown as a thumbnail";
  return null;
}

/** How much a picture stands out on its site: large, shown large, high on the homepage. */
export function weight(item: Found): number {
  const file = Math.min(item.width * item.height || item.shownWidth * item.shownHeight * 2, 3_000_000);
  const shown = Math.min(item.shownWidth * item.shownHeight, 1_200_000) || 200_000;
  return Math.sqrt(file) * Math.sqrt(shown) * (item.page === 0 ? 1.4 : 1) * (item.page === 0 && item.top < 1400 ? 1.25 : 1) * (item.from === "og" ? 0.6 : 1);
}

/** The pictures worth showing to the reader, the most prominent first, each file once. */
export function shortlist(found: Found[], most = 28): Found[] {
  const best = new Map<string, Found>();
  for (const item of found) {
    if (unfit(item)) continue;
    const key = sameFile(item.url);
    const kept = best.get(key);
    // Of one picture in several sizes the largest file is kept, with the prominence of its best showing.
    if (!kept || item.width * item.height > kept.width * kept.height) best.set(key, kept ? { ...item, shownWidth: Math.max(item.shownWidth, kept.shownWidth), shownHeight: Math.max(item.shownHeight, kept.shownHeight), page: Math.min(item.page, kept.page), top: Math.min(item.top, kept.top) } : item);
  }
  return [...best.values()].sort((a, b) => weight(b) - weight(a)).slice(0, most);
}

/** Two pictures that look the same, by a hash of 64 light and dark fields: the same shot saved twice, or cut a little differently. */
export function alike(a: string, b: string): boolean {
  if (a.length !== b.length || !a) return false;
  let apart = 0;
  for (let at = 0; at < a.length; at += 1) if (a[at] !== b[at]) apart += 1;
  return apart <= 5;
}
