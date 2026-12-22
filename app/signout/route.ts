import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

/** Clears the session cookie and goes to the login page — used when the API rejects the session. */
export function GET(req: NextRequest) {
  const reason = req.nextUrl.searchParams.get("reason") ?? "signed-out";
  // A relative address: behind Azure, req.nextUrl holds the server's own address (0.0.0.0), not the site's
  const res = new NextResponse(null, { status: 307, headers: { Location: `/login?reason=${encodeURIComponent(reason)}` } });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
