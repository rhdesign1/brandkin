import { randomUUID } from "node:crypto";
import { safeFilename } from "@/lib/media";
import type { BrandAssetKind } from "@/lib/generate/types";

const MB = 1024 * 1024;

/** What each kind of brand file may be, and how big. */
export const ASSET_RULES: Record<BrandAssetKind, { types: string[]; maxBytes: number }> = {
  manual: { types: ["application/pdf"], maxBytes: 60 * MB },
  ad: { types: ["image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/quicktime", "video/webm"], maxBytes: 60 * MB },
  screenshot: { types: ["image/png", "image/jpeg", "image/webp"], maxBytes: 20 * MB },
  "customer-logo": { types: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"], maxBytes: 5 * MB },
  "partner-logo": { types: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"], maxBytes: 5 * MB },
  person: { types: ["image/png", "image/jpeg", "image/webp"], maxBytes: 20 * MB },
  photo: { types: ["image/png", "image/jpeg", "image/webp"], maxBytes: 20 * MB },
  illustration: { types: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"], maxBytes: 20 * MB },
  font: { types: ["font/woff2", "font/otf", "font/ttf"], maxBytes: 3 * MB },
};

const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "font/woff2": "woff2",
  "font/otf": "otf",
  "font/ttf": "ttf",
};

export function ownerPrefix(userId: string): string {
  return `brand/${safeFilename(userId) || "local"}/`;
}

/** A new private object key under the owner's folder. */
export function newAssetKey(userId: string, kind: BrandAssetKind, mime: string): string {
  return `${ownerPrefix(userId)}${kind}-${randomUUID()}.${EXTENSIONS[mime] ?? "bin"}`;
}

export function ownsAsset(userId: string, key: string): boolean {
  const clean = safeFilename(key);
  return clean === key && clean.startsWith(ownerPrefix(userId));
}

export function checkAsset(kind: BrandAssetKind, mime: string, size: number): string | null {
  const rule = ASSET_RULES[kind];
  if (!rule) return "Unknown file kind.";
  if (!rule.types.includes(mime)) return kind === "manual" ? "A brand manual has to be a PDF." : "This file type is not supported here.";
  if (!(size > 0)) return "The file is empty.";
  if (size > rule.maxBytes) return `The file is over ${Math.round(rule.maxBytes / MB)} MB.`;
  return null;
}
