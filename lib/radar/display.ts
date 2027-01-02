import type { RadarAd } from "@/lib/radar/types";
import { previewSrc } from "@/lib/preview";

const numberFormat = new Intl.NumberFormat("en");

/** Lowercase letters and digits of a name, to tell a suggestion from a competitor already watched. */
export function companyKey(value: string): string {
  return value.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\.[a-z]{2,}(\/.*)?$/, "").replace(/[^a-z0-9]+/g, "");
}

/** Where the card and the detail show the ad's picture: the stored copy, else the provider's link. */
export function radarImage(ad: RadarAd, width = 480): string | null {
  if (ad.storageKey) return previewSrc(ad.storageKey, width);
  if (ad.mediaUrl && ad.mediaType !== "video") return ad.mediaUrl;
  return null;
}

/** The ad platform's name as people know it. */
export function platformLabel(platform: RadarAd["platform"]): string {
  return platform === "meta" ? "Meta" : platform === "google" ? "Google" : "LinkedIn";
}

export function runLabel(ad: RadarAd): string {
  if (ad.runDays == null) return ad.isActive ? "Running" : "";
  const days = `${numberFormat.format(ad.runDays)} ${ad.runDays === 1 ? "day" : "days"}`;
  return ad.isActive === false ? days : `${days}, running`;
}
