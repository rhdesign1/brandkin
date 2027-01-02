import { claudeReady } from "@/lib/claude";
import { judgeName } from "@/lib/generate/judge";
import { assetSrc } from "@/lib/asset-src";
import { ADS_PER_BRIEF, briefById, LIVE, TRIAL } from "@/lib/eval/briefs";
import { EVAL_KITS } from "@/lib/eval/brands";
import { listEvalAds, listVersions, type LightAd, type VersionRow } from "@/lib/eval/store";
import { apart, resultOf, shuffleKey, type Rated, type Rating, type Result } from "@/lib/eval/summary";
import { providerStatus } from "@/lib/generate/providers";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

/** What one brief of two ads costs before any was made: copy, choice, two pictures, two checks. */
const FIRST_GUESS_USD = 0.3;

export type EvalPictureView = { src: string; width: number; height: number };
export type RateItem = { id: string; brand: string; brief: string; type: string; pictures: EvalPictureView[] };
export type RatedItem = RateItem & { rating: Rating; comment: string | null; version: string; stage: string; notes: string[] };
export type VersionView = { id: string; label: string; createdAt: string; made: number; left: string[]; spent: number; plain: Result; checked: Result };

export type EvalOverview = {
  /** `claude` is false when its key is missing: another model then plans and checks, or none does. `judge` names who. */
  ready: { table: boolean; models: boolean; claude: boolean; judge: string };
  briefs: number;
  trial: string[];
  adsPerBrief: number;
  /** What one more brief costs, from what the last ones did. */
  usdPerBrief: number;
  /** Models that were used and whose price is not in the sums. */
  unpriced: string[];
  versions: VersionView[];
  /** Ads without a rating, mixed. Nothing here says which version made them. */
  queue: RateItem[];
  rated: number;
  /** Told apart only once every ad has its rating. */
  results: { items: RatedItem[]; /** The last two versions differ by more than chance. */ apart: boolean | null } | null;
};

const asRated = (ad: LightAd): Rated => ({ briefId: ad.brief_id, slot: ad.slot, arm: ad.arm, held: ad.held, rating: ad.rating, usdMade: Number(ad.usd_made), usdCheck: Number(ad.usd_check), msMade: ad.ms_made, msCheck: ad.ms_check });

/** Every ad is paid for once, however many pictures of it are rated. */
function spentOn(ads: LightAd[]): number {
  return [...new Map(ads.map((ad) => [`${ad.brief_id}:${ad.slot}`, ad])).values()].reduce((sum, ad) => sum + Number(ad.usd_made) + Number(ad.usd_check), 0);
}

function itemOf(ad: LightAd, version: VersionRow | undefined): RateItem {
  const brief = briefById(ad.brief_id);
  const kit = brief && brief.brand !== "own" ? EVAL_KITS[brief.brand]() : version?.kit;
  return {
    id: ad.id,
    brand: kit?.name ?? "Your brand",
    brief: brief?.text ?? "A brief that is no longer used",
    type: brief ? ARCHETYPE_FULL[brief.type] : "",
    pictures: ad.pictures.map((picture) => ({ src: assetSrc(picture.key), width: picture.width, height: picture.height })),
  };
}

const STAGE = { plain: "before the check", checked: "after the check", both: "passed the check unchanged" } as const;

export async function evalOverview(userId: string): Promise<EvalOverview> {
  const stored = await Promise.all([listVersions(userId), listEvalAds(userId)]).catch(() => null);
  // A version put aside was a trial of one thing on a brief or two: it is neither rated nor compared.
  const [versions, ads] = stored ? [stored[0].filter((row) => row.models?.aside !== "1"), stored[1]] : [[], []];
  const byVersion = new Map(versions.map((row) => [row.id, row]));
  // Only what was made for a real brand is rated and counted.
  const live = new Set(LIVE.map((brief) => brief.id));
  const known = ads.filter((ad) => byVersion.has(ad.version_id) && live.has(ad.brief_id));
  const views = versions.map((row): VersionView => {
    const own = known.filter((ad) => ad.version_id === row.id);
    const done = new Set(own.map((ad) => ad.brief_id));
    const rated = own.map(asRated);
    return { id: row.id, label: row.label, createdAt: row.created_at, made: done.size, left: LIVE.filter((brief) => !done.has(brief.id)).map((brief) => brief.id), spent: spentOn(own), plain: resultOf(rated, "plain"), checked: resultOf(rated, "checked") };
  });
  const open = known.filter((ad) => !ad.rating).sort((a, b) => shuffleKey(a.id) - shuffleKey(b.id));
  const briefsMade = views.reduce((sum, view) => sum + view.made, 0);
  const total = views.reduce((sum, view) => sum + view.spent, 0);
  const last = views.filter((view) => view.checked.rated);
  return {
    ready: { table: Boolean(stored), models: providerStatus().copy !== "mock" || process.env.NODE_ENV !== "production", claude: claudeReady(), judge: judgeName("critic") },
    briefs: LIVE.length,
    trial: TRIAL,
    adsPerBrief: ADS_PER_BRIEF,
    usdPerBrief: briefsMade && total ? total / briefsMade : FIRST_GUESS_USD,
    unpriced: [...new Set(known.flatMap((ad) => ad.unpriced))],
    versions: views,
    queue: open.map((ad) => itemOf(ad, byVersion.get(ad.version_id))),
    rated: known.length - open.length,
    results: known.length && !open.length
      ? {
        items: known.flatMap((ad): RatedItem[] => (ad.rating ? [{ ...itemOf(ad, byVersion.get(ad.version_id)), rating: ad.rating, comment: ad.comment, version: byVersion.get(ad.version_id)?.label ?? "", stage: STAGE[ad.arm], notes: ad.notes }] : [])),
        apart: last.length > 1 ? apart(last[last.length - 2].checked, last[last.length - 1].checked) : null,
      }
      : null,
  };
}
