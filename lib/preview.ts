/**
 * The address of an ad's small preview. One place builds it, so one number can make every browser ask again: a preview
 * is kept by the browser for a day, and a change to how previews are made would not show before that.
 *
 * 2 (2 Jan 2027): previews no longer carry the "Adkin" stamp. The server that makes them has no fonts, so the word came
 * out as five small squares in the corner of every ad.
 */
const PREVIEW_VERSION = 2;

export function previewSrc(storageKey: string, width = 480): string {
  return `/api/media/preview/${encodeURIComponent(storageKey)}?w=${width}&v=${PREVIEW_VERSION}`;
}

/** A preview address kept from before (a chat, a saved run), brought to the current version. */
export function currentPreview(src: string): string {
  if (!src.includes("/api/media/preview/")) return src;
  const [path, hash = ""] = src.split("#");
  const bare = path.replace(/([?&])v=\d+(&|$)/, (_, lead: string, tail: string) => (tail ? lead : "")).replace(/[?&]$/, "");
  const sized = /[?&]w=/.test(bare) ? bare : `${bare}${bare.includes("?") ? "&" : "?"}w=480`;
  return `${sized}&v=${PREVIEW_VERSION}${hash ? `#${hash}` : ""}`;
}
