/** The address one of the person's own files is served at, and the key behind such an address. Used on both sides. */
export function assetSrc(key: string): string {
  return `/api/brand/assets/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export function assetKey(src: string): string | null {
  const path = src.match(/^\/api\/brand\/assets\/(.+)$/)?.[1];
  if (!path) return null;
  try {
    return path.split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
}
