import { NextResponse } from "next/server";
import { requireApprover } from "@/lib/approver";
import { removeFromLibrary, undoLibraryRemoval } from "@/lib/library-removal";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let actor = "";
  try {
    actor = await requireApprover();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Admin plan is required.";
    const status = message.toLowerCase().includes("admin") ? 403 : 401;
    return NextResponse.json({ error: message }, { status });
  }
  try {
    const body = (await request.json().catch(() => ({}))) as { ids?: unknown; undo?: unknown };
    if (typeof body.undo === "string" && body.undo) {
      await undoLibraryRemoval(body.undo);
      return NextResponse.json({ ok: true });
    }
    const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string") : [];
    const removalId = await removeFromLibrary(ids, actor);
    return NextResponse.json({ removalId });
  } catch (error) {
    const raw = error instanceof Error ? error.message : "Could not remove the ads.";
    let message = raw;
    try {
      const parsed = JSON.parse(raw) as { message?: string };
      if (parsed.message) message = parsed.message;
    } catch {
      message = raw;
    }
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
