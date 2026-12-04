import { NextResponse } from "next/server";
import { parseFilters } from "@/lib/filters";
import { queryLibrary } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = await queryLibrary(parseFilters(url.searchParams), {
    counts: url.searchParams.get("counts") !== "0",
  });
  return NextResponse.json(result);
}
