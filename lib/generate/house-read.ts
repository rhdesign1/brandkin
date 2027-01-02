import { createHash } from "node:crypto";
import sharp from "sharp";
import { groundOf, houseFrom, HOUSE_RULES, HOUSE_SCHEMA, readSeen } from "@/lib/generate/house";
import { askJudge } from "@/lib/generate/judge";
import { saveHouseStyle } from "@/lib/generate/store";
import type { BrandKit, HouseStyle } from "@/lib/generate/types";
import { readStoredMedia } from "@/lib/media";
import { ownCompany } from "@/lib/radar/own";
import { listRadarAds } from "@/lib/radar/store";

/*
 * Reads the look of a brand's own ads: the ones it uploaded and the ones found running on Meta and LinkedIn. What each
 * stands on is measured off its pixels, which costs nothing; how the type is set and what is shown is looked at once by a
 * model. Nothing is read again until the set of ads changes.
 */

/** As many ads have their ground measured. */
const MEASURED = 12;
/** As many are shown to the model: a handful already shows the look. */
const LOOKED_AT = 6;
const EDGE = 48;
const UPLOADED_FIRST = 8;
/** Hosts the ad libraries serve pictures from. A found ad without a stored copy is read from there and nowhere else. */
const AD_HOSTS = /(^|\.)(licdn\.com|fbcdn\.net)$/;

type Source = { id: string; read: () => Promise<Buffer | null> };

async function fetched(url: string): Promise<Buffer | null> {
  let host = "";
  try { const parsed = new URL(url); host = parsed.protocol === "https:" ? parsed.hostname : ""; } catch { return null; }
  if (!AD_HOSTS.test(host)) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: "error" }).catch(() => null);
  if (!response?.ok || !(response.headers.get("content-type") ?? "").startsWith("image/")) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  return bytes.length > 0 && bytes.length <= 8_000_000 ? bytes : null;
}

/** The ads the look is read from: the person's uploads first, then the found ones that have run the longest. */
export async function houseSources(kit: BrandKit): Promise<Source[]> {
  const uploaded: Source[] = kit.business.assets
    .filter((asset) => asset.kind === "ad" && asset.mime.startsWith("image/"))
    .slice(0, UPLOADED_FIRST)
    .map((asset) => ({ id: `u:${asset.key}`, read: () => readStoredMedia(asset.key).catch(() => null) }));
  const row = await ownCompany(kit, false).catch(() => null);
  const ads = row ? await listRadarAds([{ id: row.id, name: row.name }]).catch(() => []) : [];
  const pictures = new Set<string>();
  const found: Source[] = ads
    .filter((ad) => ad.mediaType !== "video" && (ad.storageKey || ad.mediaUrl))
    .sort((a, b) => (b.runDays ?? 0) - (a.runDays ?? 0) || a.id.localeCompare(b.id))
    // One picture counts once, however many ads run it.
    .filter((ad) => { const picture = (ad.mediaUrl ?? ad.storageKey ?? "").split("?")[0]; return pictures.has(picture) ? false : Boolean(pictures.add(picture)); })
    .map((ad) => ({ id: `f:${ad.id}`, read: () => (ad.storageKey ? readStoredMedia(ad.storageKey).catch(() => null) : fetched(ad.mediaUrl ?? "")) }));
  return [...uploaded, ...found].slice(0, MEASURED);
}

export const signatureOf = (ids: string[]): string => createHash("sha1").update([...ids].sort().join("\n")).digest("hex").slice(0, 16);

/** What one ad stands on. Null for a file that is no picture. */
export async function edgeOf(bytes: Buffer) {
  const raw = await sharp(bytes, { pages: 1 }).resize(EDGE, EDGE, { fit: "fill" }).flatten({ background: "#ffffff" }).removeAlpha().raw().toBuffer().catch(() => null);
  return raw && raw.length === EDGE * EDGE * 3 ? groundOf(raw, EDGE) : null;
}

const small = (bytes: Buffer) => sharp(bytes, { pages: 1 }).resize(768, 768, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 78 }).toBuffer().catch(() => null);

/**
 * The look of the brand's own ads, read when the ads it comes from have changed and kept on the brand. Returns what is
 * stored when nothing changed, and null when the brand has no ad to go by.
 */
export async function ensureHouseStyle(userId: string, kit: BrandKit): Promise<HouseStyle | null> {
  const sources = await houseSources(kit);
  if (!sources.length) {
    if (kit.house) await saveHouseStyle(userId, null).catch(() => undefined);
    return null;
  }
  const signature = signatureOf(sources.map((source) => source.id));
  if (kit.house?.signature === signature) return kit.house;
  // The model could not look a moment ago: the grounds stand, and the look is tried again later, not on every visit.
  if (kit.house?.signature === `${signature}:open` && Date.now() - Date.parse(kit.house.readAt) < 10 * 60_000) return kit.house;
  const files = (await Promise.all(sources.map((source) => source.read()))).filter((bytes): bytes is Buffer => Boolean(bytes));
  const measured = (await Promise.all(files.map(async (bytes) => ({ bytes, edge: await edgeOf(bytes) })))).flatMap((item) => (item.edge ? [{ bytes: item.bytes, edge: item.edge }] : []));
  // Nothing could be opened: what is stored stays, and the next visit tries again.
  if (!measured.length) return kit.house ?? null;
  const pictures = (await Promise.all(measured.slice(0, LOOKED_AT).map((item) => small(item.bytes)))).flatMap((bytes) => (bytes ? [bytes] : []));
  const answer = pictures.length
    ? await askJudge({ role: "reader", system: HOUSE_RULES, text: `${pictures.length} ads follow in order, numbered from 1.`, images: pictures, schema: HOUSE_SCHEMA, effort: "low", maxTokens: 4000 }, { timeoutMs: 60_000 }).catch(() => null)
    : null;
  const seen = answer?.value ? readSeen(answer.value) : null;
  if (answer) console.log(`[house] looked at ${pictures.length} ads with ${answer.by}, ${answer.usd.toFixed(3)} USD${answer.problem ? `, ${answer.problem}` : ""}`);
  // Without the model's look the grounds still count; the signature is left open so the look is tried again next time.
  const house = houseFrom(measured.map((item) => item.edge), seen, seen ? signature : `${signature}:open`, new Date().toISOString());
  await saveHouseStyle(userId, house).catch((error) => console.error("[house] not saved:", error));
  return house;
}
