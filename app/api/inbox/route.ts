import { NextResponse } from "next/server";
import { currentActor } from "@/lib/actor";
import { requireApprover } from "@/lib/approver";
import type { AdvertiserReview } from "@/lib/advertisers";
import { restoreAdvertiserReviews, reviewBrands, reviewCandidates, triageCandidates } from "@/lib/inbox";
import { capabilities } from "@/lib/plan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function idsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
}

function isReview(value: unknown): value is AdvertiserReview {
  if (!value || typeof value !== "object") return false;
  const row = value as AdvertiserReview;
  return typeof row.company_key === "string" && typeof row.company === "string" && (row.status === "allow" || row.status === "block" || row.status === "unknown");
}

function reviewsOf(value: unknown): AdvertiserReview[] {
  return Array.isArray(value) ? value.filter(isReview) : [];
}

export async function POST(request: Request) {
  try {
    const actor = await currentActor();
    if (!actor || !capabilities(actor.plan).inbox) {
      return NextResponse.json({ error: "Admin plan is required." }, { status: 403 });
    }
    const body = (await request.json()) as {
      ids?: string[];
      approve?: string[];
      reject?: string[];
      action?: "approve" | "reject" | "restore" | "triage" | "brands";
      note?: string | null;
      allow?: AdvertiserReview[];
      block?: AdvertiserReview[];
      reviews?: AdvertiserReview[];
    };
    const note = body.note?.trim() || null;
    if (body.action === "brands") {
      const allow = reviewsOf(body.allow);
      const block = reviewsOf(body.block);
      if (!allow.length && !block.length) return NextResponse.json({ error: "Choose at least one brand." }, { status: 400 });
      const approver = allow.length ? await requireApprover() : null;
      await reviewBrands(allow, block, note, approver);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "triage") {
      const approve = idsOf(body.approve);
      const reject = idsOf(body.reject);
      if (!approve.length && !reject.length) return NextResponse.json({ error: "Choose at least one ad." }, { status: 400 });
      const approver = approve.length ? await requireApprover() : null;
      await triageCandidates(approve, reject, note, approver);
      return NextResponse.json({ ok: true });
    }
    const ids = idsOf(body.ids);
    if (!ids.length) return NextResponse.json({ error: "Choose at least one ad." }, { status: 400 });
    if (body.action !== "approve" && body.action !== "reject" && body.action !== "restore") {
      return NextResponse.json({ error: "Action must be approve, reject, or restore." }, { status: 400 });
    }
    const approver = body.action === "approve" ? await requireApprover() : null;
    await reviewCandidates(ids, body.action, note, true, approver);
    if (body.action === "restore" && Array.isArray(body.reviews)) {
      await restoreAdvertiserReviews(body.reviews.filter(isReview));
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the inbox.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
