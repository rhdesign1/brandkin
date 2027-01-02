import { NextResponse } from "next/server";
import { SITE_GATE_COOKIE, safeNextPath, siteGatePassword, siteGateToken, siteGateTokensMatch } from "@/lib/site-gate";

export const dynamic = "force-dynamic";

const MAX_AGE = 60 * 60 * 24 * 30;

export async function POST(request: Request) {
  const form = await request.formData();
  const next = safeNextPath(String(form.get("next") ?? ""));
  const destination = new URL(next, request.url);
  const configured = siteGatePassword();
  if (!configured) return NextResponse.redirect(destination, 303);
  const submitted = String(form.get("password") ?? "");
  const expected = await siteGateToken(configured);
  const actual = await siteGateToken(submitted);
  if (!siteGateTokensMatch(actual, expected)) {
    const back = new URL("/gate", request.url);
    back.searchParams.set("next", next);
    back.searchParams.set("error", "1");
    return NextResponse.redirect(back, 303);
  }
  const response = NextResponse.redirect(destination, 303);
  response.cookies.set(SITE_GATE_COOKIE, expected, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return response;
}
