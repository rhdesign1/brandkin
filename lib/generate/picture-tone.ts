/** Whether the top of a picture, where an ad sets its line on it, is light or dark. Null when the picture cannot be opened. */
export async function calmTone(url: string): Promise<"light" | "dark" | null> {
  try {
    const bytes = url.startsWith("data:")
      ? Buffer.from(url.slice(url.indexOf(",") + 1), "base64")
      : /^https:\/\//.test(url) ? Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(15_000) })).arrayBuffer()) : null;
    if (!bytes?.length) return null;
    const { default: sharp } = await import("sharp");
    const data = await sharp(bytes).resize(32, 39, { fit: "fill" }).removeAlpha().raw().toBuffer();
    // The top third, by how bright the eye takes it.
    let sum = 0;
    const pixels = 32 * 13;
    for (let at = 0; at < pixels * 3; at += 3) sum += (0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2]) / 255;
    return sum / pixels > 0.55 ? "light" : "dark";
  } catch {
    return null;
  }
}
