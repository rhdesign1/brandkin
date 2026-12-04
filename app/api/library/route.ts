import { NextResponse } from "next/server";
import { parseFilters } from "@/lib/filters";
import { queryLibrary } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = await queryLibrary(parseFilters(url.searchParams));
  return NextResponse.json(result);
}
