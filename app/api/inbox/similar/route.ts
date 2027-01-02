import { NextResponse } from "next/server";
import { SIMILARITY_MIN } from "@/lib/similarity";
import { supabaseConfigured } from "@/lib/auth";
import { supabaseRest } from "@/lib/supabase-rest";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Pending candidates visually close to the given examples. Nothing is rejected. */
export async function POST(request: Request) {
  try {
    if (!supabaseConfigured()) return NextResponse.json({ matches: [] });
    const body = (await request.json()) as { ids?: string[] };
    const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === "string" && id) : [];
    if (!ids.length) return NextResponse.json({ matches: [] });
    const { data } = await supabaseRest<{ id: string; similarity: number }[]>("rpc/similar_pending", {
      method: "POST",
      body: JSON.stringify({ example_ids: ids, min_similarity: SIMILARITY_MIN }),
    });
    return NextResponse.json({
      threshold: SIMILARITY_MIN,
      matches: (data ?? []).map((row) => ({ id: row.id, similarity: Number(row.similarity) })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not find similar ads.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
