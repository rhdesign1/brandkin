import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkConfigured } from "@/lib/auth";

const isPublic = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)", "/api/health(.*)", "/terms(.*)"]);

const protect = clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) await auth.protect();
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

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  if (process.env.NODE_ENV === "development" && request.nextUrl.pathname.startsWith("/dev")) {
    return NextResponse.next();
  }
  if (!clerkConfigured() && process.env.NODE_ENV === "development" && request.nextUrl.pathname.startsWith("/onboarding")) {
    return NextResponse.next();
  }
  if (
    process.env.NODE_ENV === "development" &&
    request.nextUrl.pathname.startsWith("/api/generate")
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
