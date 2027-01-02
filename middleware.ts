import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkConfigured } from "@/lib/auth";
import { runnerPath, runnerUser } from "@/lib/runner";
import { SITE_GATE_COOKIE, isSiteGateOpen, safeNextPath, siteGatePassword, siteGateToken, siteGateTokensMatch } from "@/lib/site-gate";

const isPublic = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)", "/api/health(.*)", "/terms(.*)", "/robots.txt", "/gate", "/api/site-gate"]);

const protect = clerkMiddleware(async (auth, req) => {
  if (isPublic(req)) return;
  const { userId, redirectToSignIn } = await auth();
  if (userId) return;
  // auth.protect() answers non-document requests with a rewrite to a missing URL
  // (x-clerk-auth-reason: protect-rewrite). Next then paints a blank client error.
  // Send people to sign-in, and keep API routes closed with 401.
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  }
  return redirectToSignIn({ returnBackUrl: req.url });
});

function closed(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/sign-in";
  url.search = "";
  return NextResponse.redirect(url);
}

async function enforceSiteGate(request: NextRequest): Promise<NextResponse | null> {
  const password = siteGatePassword();
  if (!password) return null;
  const path = request.nextUrl.pathname;
  if (isSiteGateOpen(path)) {
    if (path !== "/gate" || request.method !== "GET") return null;
    const token = await siteGateToken(password);
    const cookie = request.cookies.get(SITE_GATE_COOKIE)?.value ?? "";
    if (!siteGateTokensMatch(cookie, token)) return null;
    return NextResponse.redirect(new URL(safeNextPath(request.nextUrl.searchParams.get("next")), request.url), 303);
  }
  const token = await siteGateToken(password);
  const cookie = request.cookies.get(SITE_GATE_COOKIE)?.value ?? "";
  if (siteGateTokensMatch(cookie, token)) return null;
  if (path.startsWith("/api/")) return NextResponse.json({ error: "Password required." }, { status: 401 });
  const url = request.nextUrl.clone();
  const next = `${path}${request.nextUrl.search}`;
  url.pathname = "/gate";
  url.search = "";
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url, 303);
}

export default async function middleware(request: NextRequest, event: NextFetchEvent) {
  // The tester's secret opens its few addresses and nothing else; the routes check it again.
  if (runnerPath(request.nextUrl.pathname) && (await runnerUser(request.headers))) return NextResponse.next();
  const gated = await enforceSiteGate(request);
  if (gated) return gated;
  if (process.env.NODE_ENV === "development" && request.nextUrl.pathname.startsWith("/dev")) {
    return NextResponse.next();
  }
  if (!clerkConfigured() && process.env.NODE_ENV === "development" && request.nextUrl.pathname.startsWith("/onboarding")) {
    return NextResponse.next();
  }
  if (
    process.env.NODE_ENV === "development" &&
    (request.nextUrl.pathname.startsWith("/api/generate") || request.nextUrl.pathname.startsWith("/api/brand"))
  ) {
    return NextResponse.next();
  }
  if (!clerkConfigured()) {
    if (isPublic(request)) return NextResponse.next();
    return closed(request);
  }
  return protect(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
