import { createHash, randomBytes } from "node:crypto";

export const API_PAGE_MAX = 24;
export const API_PER_MINUTE = 60;
export const API_PER_DAY = 2_000;
export const ANOMALY_ADS_PER_HOUR = 400;
export const MEDIA_SIGNED_TTL_SECONDS = 180;

export function hashApiKey(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function createApiKey(): { secret: string; prefix: string; hash: string } {
  const secret = `bk_${randomBytes(24).toString("base64url")}`;
  return { secret, prefix: secret.slice(0, 11), hash: hashApiKey(secret) };
}

/** Null means the caller asked for more than the cap. */
export function cappedPageSize(raw: string | null): number | null {
  if (raw == null || raw === "") return API_PAGE_MAX;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > API_PAGE_MAX) return null;
  return value;
}

export function accessDecision(input: { minuteCount: number; dayCount: number; distinctAdsThisHour: number }) {
  return {
    limited: input.minuteCount >= API_PER_MINUTE || input.dayCount >= API_PER_DAY,
    anomaly: input.distinctAdsThisHour > ANOMALY_ADS_PER_HOUR,
  };
}
