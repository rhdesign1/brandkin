import { NextResponse } from "next/server";
import { supabaseConfigured } from "@/lib/auth";
import { supabaseRest } from "@/lib/supabase-rest";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Allow and block list for Scout. Allow is a fast-track flag, not a publish. */
export async function GET() {
  if (!supabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
  const { data } = await supabaseRest<Record<string, unknown>[]>("scout_advertiser_reviews?select=company_key,company,status,note,reviewed_at&order=status.asc,company.asc");
  return NextResponse.json({ advertisers: data ?? [] });
}
