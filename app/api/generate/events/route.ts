import { generationActor } from "@/lib/generate/access";
import { isUuid, logEvent } from "@/lib/generate/log";
import { supabaseConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

const KINDS = new Set(["opened", "edited", "more_like_this", "regenerated", "exported", "liked", "disliked"]);

export async function POST(request: Request) {
  const actor = await generationActor();
  if ("error" in actor) return Response.json({ error: actor.error }, { status: actor.status });
  if (!supabaseConfigured()) return Response.json({ stored: false });
  const body = (await request.json().catch(() => ({}))) as {
    generationId?: string;
    variantId?: string;
    kind?: string;
    diff?: unknown;
  };
  const generationId = body.generationId || "";
  const variantId = body.variantId || "";
  const kind = body.kind || "";
  if (!isUuid(generationId) || !isUuid(variantId) || !KINDS.has(kind)) {
    return Response.json({ error: "Missing generation, variant, or signal." }, { status: 400 });
  }
  let diff: Record<string, unknown> | null = null;
  if (body.diff && typeof body.diff === "object" && !Array.isArray(body.diff)) {
    const encoded = JSON.stringify(body.diff);
    if (encoded.length > 8000) return Response.json({ error: "That edit is too large to store." }, { status: 400 });
    diff = body.diff as Record<string, unknown>;
  }
  const stored = await logEvent({ userId: actor.userId, generationId, variantId, kind, diff }).catch(() => false);
  if (!stored) return Response.json({ error: "That variant is not on this account." }, { status: 403 });
  return Response.json({ stored: true });
}
