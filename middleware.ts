import { NextResponse, type NextRequest } from "next/server";

// Block cross-site writes: another site open in the browser must not be able to
// POST/PATCH/DELETE to the tracker (there is no login; Tailscale is the boundary).
export function middleware(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return NextResponse.next();

  const site = req.headers.get("sec-fetch-site");
  if (site) {
    return site === "same-origin" || site === "none"
      ? NextResponse.next()
      : NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  // Older browsers / plain-http origins may omit Sec-Fetch-Site: fall back to Origin.
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {}
    if (originHost !== host) {
      return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
