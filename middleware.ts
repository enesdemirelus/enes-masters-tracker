import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";

/** Reachable without a session: the login page and Better Auth's own endpoints. */
const isPublic = (path: string) => path === "/login" || path.startsWith("/api/auth/");

function crossSiteBlocked(req: NextRequest): boolean {
  if (req.method === "GET" || req.method === "HEAD") return false;
  const site = req.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  // Older browsers / plain-http origins may omit Sec-Fetch-Site: fall back to Origin.
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

/**
 * 1. Block cross-site writes to the API (CSRF).
 * 2. Require a valid Better Auth session (checked against the DB, Node runtime)
 *    everywhere except /login and /api/auth/*: pages redirect to /login, API
 *    calls get 401. Sign-up is disabled, so only users created with
 *    `npm run user:add` can sign in.
 */
export default async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi && crossSiteBlocked(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  // Bodies past next.config's middlewareClientMaxBodySize (12 MB) arrive
  // truncated; refuse them up front instead of failing inside the route.
  if (isApi && Number(req.headers.get("content-length") ?? 0) > 12 * 1024 * 1024) {
    return NextResponse.json({ error: "Upload too large (10 MB max)" }, { status: 413 });
  }

  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);

  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  if (!session && !isPublic(pathname)) {
    if (isApi) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  // Everything except Next's static assets and the favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)"],
};
