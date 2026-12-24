import { randomUUID } from "node:crypto";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { briefById } from "@/lib/eval/briefs";
import { makeBrief } from "@/lib/eval/make";
import { evalOverview } from "@/lib/eval/overview";
import { addEvalAds, addVersion, listEvalAds, listVersions, rateAd } from "@/lib/eval/store";
import { RATINGS, type Rating } from "@/lib/eval/summary";
import { claudeModels } from "@/lib/claude";
import { copyModelId, imageModelId, providerStatus } from "@/lib/generate/providers";
import { runKit } from "@/lib/generate/store";
import { capabilities } from "@/lib/plan";
import { proofsFor } from "@/lib/proof/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 240;

async function admin(): Promise<{ userId: string } | null> {
  // A local copy without sign-in has one person, and no model that costs anything unless they gave it a key.
  if (!clerkConfigured()) return process.env.NODE_ENV === "production" ? null : { userId: "local" };
  const actor = await currentActor();
  return actor && capabilities(actor.plan).inbox ? actor : null;
}

const refused = () => Response.json({ error: "Admin plan is required." }, { status: 403 });
const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export async function GET() {
  const actor = await admin();
  return actor ? Response.json(await evalOverview(actor.userId)) : refused();
}

/**
 * start: a new version, which costs nothing yet. make: the ads of one brief, paid for, on a click that named the price.
 * rate: a person's verdict on one ad; without a rating it goes back to the queue.
 */
export async function POST(request: Request) {
  const actor = await admin();
  if (!actor) return refused();
  const { userId } = actor;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (body.action === "rate") {
      const rating = RATINGS.includes(body.rating as Rating) ? (body.rating as Rating) : null;
      const id = line(body.id, 60);
      if (!id || (!rating && body.rating !== null)) return Response.json({ error: "Unknown rating." }, { status: 400 });
      await rateAd(userId, id, rating, rating ? line(body.comment, 1000) || null : null);
      return Response.json({ ok: true });
    }
    const versions = await listVersions(userId);
    if (body.action === "start") {
      const label = line(body.label, 120);
      if (!label) return Response.json({ error: "Say what is different in this version." }, { status: 400 });
      const [first] = versions;
      const kit = first?.kit ?? (await runKit(userId, body.kit));
      if (!kit) return Response.json({ error: "Set up your brand first. Eight of the briefs are made for it." }, { status: 400 });
      const status = providerStatus();
      const models = claudeModels();
      const id = randomUUID();
      await addVersion({
        id, user_id: userId, label, commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null,
        models: { copy: copyModelId(), image: imageModelId(status.image), director: models.director, critic: models.critic },
        kit, proofs: first?.proofs ?? (await proofsFor(userId, "name" in kit ? (kit as Parameters<typeof proofsFor>[1]) : null)),
        created_at: new Date().toISOString(),
      });
      return Response.json({ id });
    }
    if (body.action === "make") {
      const brief = briefById(line(body.brief, 60));
      const version = versions.find((row) => row.id === body.version);
      if (!brief || !version) return Response.json({ error: "Unknown brief or version." }, { status: 400 });
      const ads = await listEvalAds(userId);
      if (ads.some((ad) => ad.version_id === version.id && ad.brief_id === brief.id)) return Response.json({ ok: true });
      // The first version that made this brief decides which library ads it follows.
      const order = new Map(versions.map((row, index) => [row.id, index]));
      const refs = ads.filter((ad) => ad.brief_id === brief.id && ad.refs.length).sort((a, b) => (order.get(a.version_id) ?? 99) - (order.get(b.version_id) ?? 99))[0]?.refs ?? [];
      await addEvalAds(await makeBrief({ version, brief, refs, userId }));
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("[evaluate]", error);
    return Response.json({ error: error instanceof Error ? error.message.slice(0, 200) : "That did not work. Try again." }, { status: 500 });
  }
}
