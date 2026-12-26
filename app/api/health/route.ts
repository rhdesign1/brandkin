import { NextResponse } from "next/server";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import { loadAds, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const { ads, mode } = await loadAds();
  return NextResponse.json({
    ok: true,
    ads: ads.length,
    mode,
    clerk: clerkConfigured(),
    supabase: supabaseConfigured(),
    database: (await storageMode()) === "postgres",
  });
}
