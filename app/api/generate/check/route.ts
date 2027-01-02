import { storedPicture } from "@/lib/blueprint/picture";
import { generationActor } from "@/lib/generate/access";
import { watchedCategory } from "@/lib/generate/competitor-refs";
import { readVariant } from "@/lib/generate/history";
import { inspectAd } from "@/lib/generate/inspect";
import { keepPicture } from "@/lib/generate/keep-picture";
import { keepVariant, loggedAd } from "@/lib/generate/log";
import { sentVariant } from "@/lib/generate/sent-variant";
import { guardFor, pickedStarts } from "@/lib/generate/starts";
import { runKit } from "@/lib/generate/store";
import type { AdCheck, GeneratedVariant, VariantReference } from "@/lib/generate/types";
import { proofsFor } from "@/lib/proof/store";
import { tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const BUDGET_MS = 95_000;

const answer = (variant: GeneratedVariant, check: AdCheck, missing: { missingFonts: string[]; noLogo: boolean } = { missingFonts: [], noLogo: false }) =>
  Response.json({ variant, passed: check.passed, safe: check.safe, score: check.score, missingFonts: missing.missingFonts, noLogo: missing.noLogo });

/** The ad a new one follows: its picture for the critic and its words to keep out. */
async function followed(userId: string, basedOn: VariantReference | null | undefined) {
  if (!basedOn) return { words: [], follows: null };
  const { references, words } = await pickedStarts(userId, [basedOn.href?.startsWith("/radar") ? `radar-${basedOn.id}` : basedOn.id], false).catch(() => ({ references: [], words: [] }));
  const picture = references[0]?.storageKey ? await storedPicture({ storageKey: references[0].storageKey }).catch(() => null) : null;
  return { words, follows: words[0] ? { picture: picture?.bytes ?? null, source: words[0] } : null };
}

/** The last check of one new ad, before the person sees it. A logged ad is read from the log, so it is checked once and as it was made. */
export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const body = (await request.json().catch(() => ({}))) as { variant?: { logId?: unknown; generationId?: unknown }; brief?: unknown; kit?: unknown };
  const logId = typeof body.variant?.logId === "string" ? body.variant.logId : "";
  const generationId = typeof body.variant?.generationId === "string" ? body.variant.generationId : "";
  const logged = await loggedAd(actor.userId, generationId, logId).catch(() => null);
  const variant = logged ? readVariant({ id: logId, generationId, ...logged }) : sentVariant(body.variant);
  if (!variant) return Response.json({ error: "There is no ad to check." }, { status: 400 });
  const known = logged?.output?.check as AdCheck | undefined;
  if (known) return answer(variant, known);
  if (tooMany(`check:${actor.userId}`, 60, 10 * 60_000)) return Response.json({ error: "That is a lot of ads at once. Try again in a few minutes." }, { status: 429 });

  const brief = logged?.brief ?? (typeof body.brief === "string" ? body.brief.slice(0, 1200) : "");
  const kit = await runKit(actor.userId, body.kit);
  const [proofs, { words, follows }, watched] = await Promise.all([proofsFor(actor.userId, kit), followed(actor.userId, variant.basedOn), watchedCategory(actor.userId, null)]);
  const result = await inspectAd({ variant, kit, proofs, brief, guard: guardFor([...words, ...watched.words], kit, brief), userId: actor.userId, follows, keepImage: (url) => keepPicture(actor.userId, url), budgetMs: BUDGET_MS });
  if (logged) await keepVariant(logId, result.variant, result.check);
  return answer(result.variant, result.check, result);
}
