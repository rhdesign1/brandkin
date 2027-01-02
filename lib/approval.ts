/** Grandfathered export, or a row Robin published from the inbox. */
export function admittedToLibrary(ad: {
  sourceOrigin: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
}): boolean {
  if (ad.sourceOrigin === "adsboard_export") return true;
  return Boolean(ad.approvedBy && ad.approvedAt);
}
