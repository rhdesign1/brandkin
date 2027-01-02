import type { AdLayout } from "@/lib/generate/layouts";
import type { BrandKit } from "@/lib/generate/types";

/**
 * The channels and tools an ad talks about, drawn as icons instead of a generated picture: "WhatsApp, phone and email in
 * one place" shows those three. Only things the brand itself names are drawn, never a guess.
 */

const NAMED = {
  whatsapp: /\bwhats\s?app\b/i,
  messenger: /\bmessenger\b/i,
  instagram: /\binstagram\b/i,
  facebook: /\bfacebook\b(?! messenger)/i,
  telegram: /\btelegram\b/i,
  viber: /\bviber\b/i,
  wechat: /\bwechat\b/i,
  slack: /\bSlack\b/,
  teams: /\b(?:microsoft|ms) teams\b/i,
  discord: /\bdiscord\b/i,
  linkedin: /\blinkedin\b/i,
  tiktok: /\btiktok\b/i,
  youtube: /\byoutube\b/i,
  zoom: /\bZoom\b/,
  notion: /\bNotion\b/,
  figma: /\bfigma\b/i,
  github: /\bgithub\b/i,
  trello: /\btrello\b/i,
  dropbox: /\bdropbox\b/i,
  drive: /\bgoogle drive\b/i,
  sheets: /\bgoogle sheets\b/i,
  shopify: /\bshopify\b/i,
  stripe: /\bStripe\b/,
  paypal: /\bpaypal\b/i,
  email: /\be-?mails?\b/i,
  phone: /\b(?:tele)?phones?\b|\b(?:phone|voice) calls?\b/i,
  sms: /\bsms\b|\btext messages?\b/i,
  chat: /\b(?:web|live|website|in-app)[ -]?chats?\b/i,
  calendar: /\bcalendars?\b/i,
  invoice: /\binvoic(?:es?|ing)\b/i,
  expense: /\bexpenses?\b|\breceipts?\b/i,
  payment: /\bpayments?\b|\bcorporate cards?\b/i,
  contract: /\bcontracts?\b/i,
} satisfies Record<string, RegExp>;

export type AdIcon = keyof typeof NAMED;

const MAX_ICONS = 6;

export function isAdIcon(value: unknown): value is AdIcon {
  return typeof value === "string" && Object.hasOwn(NAMED, value);
}

/** A saved ad's icons, read back from storage. */
export function asAdIcons(value: unknown): AdIcon[] {
  return Array.isArray(value) ? [...new Set(value.filter(isAdIcon))].slice(0, MAX_ICONS) : [];
}

/** What a text names, in the order it names it. */
export function iconsIn(text: string | null | undefined): AdIcon[] {
  if (!text) return [];
  return (Object.entries(NAMED) as [AdIcon, RegExp][])
    .map(([id, pattern]) => ({ id, at: text.search(pattern) }))
    .filter((item) => item.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((item) => item.id)
    .slice(0, MAX_ICONS);
}

/**
 * The icons for one ad, or none when a picture tells it better. Two named in the headline are enough. The half-picture layout
 * also takes them from what the brand says it does, when that lists three or more. A full photo stays a photo.
 */
export function adIcons(headline: string, layout: AdLayout, kit: BrandKit | null): AdIcon[] {
  if (layout !== "split" && layout !== "stack") return [];
  const own = iconsIn(headline);
  if (own.length >= 2) return own;
  if (layout !== "split" || !kit) return [];
  const { summary, edge, products } = kit.business;
  const said = [summary, edge, products.map((item) => `${item.name} ${item.detail}`).join(". ")];
  return said.map(iconsIn).find((icons) => icons.length >= 3) ?? [];
}

export type IconTile = { icon: AdIcon; x: number; y: number; size: number; turn: number };

/** Where each tile sits: its centre in percent of the picture, its size against the largest, and a slight turn. The first named is the largest. */
const PLACES: Record<number, Omit<IconTile, "icon">[]> = {
  1: [{ x: 50, y: 50, size: 1, turn: -5 }],
  2: [{ x: 34, y: 45, size: 1, turn: -7 }, { x: 66, y: 57, size: 1, turn: 6 }],
  3: [{ x: 50, y: 52, size: 1, turn: -4 }, { x: 19, y: 34, size: 0.7, turn: -9 }, { x: 81, y: 66, size: 0.7, turn: 8 }],
  4: [{ x: 38, y: 40, size: 0.9, turn: -6 }, { x: 67, y: 60, size: 0.9, turn: 5 }, { x: 14, y: 72, size: 0.62, turn: 8 }, { x: 87, y: 27, size: 0.62, turn: 9 }],
  5: [{ x: 50, y: 50, size: 1, turn: -5 }, { x: 18, y: 27, size: 0.64, turn: -10 }, { x: 82, y: 25, size: 0.64, turn: 8 }, { x: 21, y: 77, size: 0.64, turn: 7 }, { x: 80, y: 76, size: 0.64, turn: -8 }],
  6: [{ x: 37, y: 47, size: 0.86, turn: -6 }, { x: 64, y: 54, size: 0.86, turn: 6 }, { x: 13, y: 25, size: 0.56, turn: -9 }, { x: 87, y: 22, size: 0.56, turn: 8 }, { x: 13, y: 78, size: 0.56, turn: 8 }, { x: 88, y: 80, size: 0.56, turn: -7 }],
};

export function iconTiles(icons: AdIcon[]): IconTile[] {
  const shown = icons.slice(0, MAX_ICONS);
  return shown.map((icon, index) => ({ icon, ...PLACES[shown.length][index] }));
}
