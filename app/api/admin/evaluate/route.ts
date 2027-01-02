import { randomUUID } from "node:crypto";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { briefById, isLive } from "@/lib/eval/briefs";
import { makeBrief } from "@/lib/eval/make";
import { evalOverview } from "@/lib/eval/overview";
import { addEvalAds, addVersion, dropBrief, listEvalAds, listVersions, rateAd, tidyVersion } from "@/lib/eval/store";
import { RATINGS, type Rating } from "@/lib/eval/summary";
import { judgeName } from "@/lib/generate/judge";
import { copyModelId, imageModelId, imageSize, providerStatus } from "@/lib/generate/providers";
import { runKit } from "@/lib/generate/store";
import { coerceBrandKit } from "@/lib/generate/types";
import { readChoice, withModels } from "@/lib/generate/models";
import { capabilities } from "@/lib/plan";
import { runnerUser } from "@/lib/runner";
import { proofsFor } from "@/lib/proof/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 240;

async function admin(request: Request): Promise<{ userId: string; runner?: boolean } | null> {
  const runner = await runnerUser(request.headers);
  if (runner) return { userId: runner, runner: true };
  // A local copy without sign-in has one person, and no model that costs anything unless they gave it a key.
  if (!clerkConfigured()) return process.env.NODE_ENV === "production" ? null : { userId: "local" };
  const actor = await currentActor();
  return actor && capabilities(actor.plan).inbox ? actor : null;
}

const refused = () => Response.json({ error: "Admin plan is required." }, { status: 403 });
const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export async function GET(request: Request) {
  const actor = await admin(request);
  return actor ? Response.json(await evalOverview(actor.userId)) : refused();
}

/**
 * start: a new version, which costs nothing yet. make: the ads of one brief, paid for, on a click that named the price.
 * rate: a person's verdict on one ad; without a rating it goes back to the queue.
 */
export async function POST(request: Request) {
  const actor = await admin(request);
  if (!actor) return refused();
  const { userId } = actor;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (body.action === "rate") {
      // The verdict is a person's. A script makes the ads and never rates them.
      if (actor.runner) return refused();
      const rating = RATINGS.includes(body.rating as Rating) ? (body.rating as Rating) : null;
      const id = line(body.id, 60);
      if (!id || (!rating && body.rating !== null)) return Response.json({ error: "Unknown rating." }, { status: 400 });
      await rateAd(userId, id, rating, rating ? line(body.comment, 1000) || null : null);
      return Response.json({ ok: true });
    }
    const versions = await listVersions(userId);
    if (body.action === "tidy") {
      const id = line(body.version, 60);
      if (!versions.some((row) => row.id === id)) return Response.json({ error: "Unknown version." }, { status: 400 });
      await tidyVersion(userId, id, { label: line(body.label, 120) || undefined, aside: typeof body.aside === "boolean" ? body.aside : undefined });
      return Response.json({ ok: true });
    }
    if (body.action === "start") {
      const label = line(body.label, 120);
      if (!label) return Response.json({ error: "Say what is different in this version." }, { status: 400 });
      const [first] = versions;
      // The tester may hand over the account's brand as it would be with its profile filled in, to see what that changes.
      const given = actor.runner ? coerceBrandKit(body.kit) : null;
      // With a brand handed over, the tester may count its lines from the site as confirmed, to see the ads a person gets once they have confirmed them.
      const stood = <T extends { verified: boolean }>(proofs: T[]): T[] => (given && body.confirmed === true ? proofs.map((proof) => ({ ...proof, verified: true })) : proofs);
      const kit = given ?? first?.kit ?? (await runKit(userId, body.kit));
      if (!kit) return Response.json({ error: "Set up your brand first. Eight of the briefs are made for it." }, { status: 400 });
      const choice = readChoice(body.models);
      // What this version runs on, as the models themselves would be named.
      const names = await withModels(choice, async () => {
        const picture = choice.picture === "higgsfield" ? imageModelId("higgsfield") : choice.picture ?? imageModelId(providerStatus().image);
        return { copy: choice.copy === "anthropic" ? choice.copyModel ?? copyModelId(process.env, "anthropic") : copyModelId(process.env, choice.copy ?? undefined), image: `${picture}${picture.startsWith("gemini") ? ` ${imageSize()}` : ""}`, planner: judgeName("planner"), director: judgeName("director"), critic: judgeName("critic") };
      });
      const id = randomUUID();
      await addVersion({
        id, user_id: userId, label, commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null,
        models: { ...names, ...(Object.keys(choice).length ? { choice: JSON.stringify(choice) } : {}) },
        kit, proofs: (given ? null : first?.proofs) ?? stood(await proofsFor(userId, "name" in kit ? (kit as Parameters<typeof proofsFor>[1]) : null)),
        created_at: new Date().toISOString(),
      });
      return Response.json({ id });
    }
    if (body.action === "make") {
      const brief = briefById(line(body.brief, 60));
      const version = versions.find((row) => row.id === body.version);
      if (!brief || !version) return Response.json({ error: "Unknown brief or version." }, { status: 400 });
      if (!isLive(brief)) return Response.json({ error: "This brief is for an invented brand and is no longer made." }, { status: 400 });
      // Made again on request: the brief's unrated ads in this version go first.
      if (body.redo === true) await dropBrief(userId, version.id, brief.id);
      const ads = await listEvalAds(userId);
      if (ads.some((ad) => ad.version_id === version.id && ad.brief_id === brief.id)) return Response.json({ ok: true });
      // The first version that made this brief decides which library ads it follows.
      const order = new Map(versions.map((row, index) => [row.id, index]));
      const refs = ads.filter((ad) => ad.brief_id === brief.id && ad.refs.length).sort((a, b) => (order.get(a.version_id) ?? 99) - (order.get(b.version_id) ?? 99))[0]?.refs ?? [];
      // The tester may ask for a whole set of four, as the app makes one: one ad in four shows a made object.
      await addEvalAds(await makeBrief({ version, brief, refs, userId, ...(actor.runner && body.ads === 4 ? { ads: 4 } : {}) }));
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("[evaluate]", error);
    return Response.json({ error: error instanceof Error ? error.message.slice(0, 200) : "That did not work. Try again." }, { status: 500 });
  }
}
