import { NextResponse } from "next/server";
import { reviewCandidates } from "@/lib/inbox";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { ids?: string[]; action?: "approve" | "reject" | "restore"; note?: string | null };
    const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === "string" && id) : [];
    if (!ids.length) return NextResponse.json({ error: "Choose at least one ad." }, { status: 400 });
    if (body.action !== "approve" && body.action !== "reject" && body.action !== "restore") {
      return NextResponse.json({ error: "Action must be approve, reject, or restore." }, { status: 400 });
    }
    await reviewCandidates(ids, body.action, body.note?.trim() || null);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the inbox.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
