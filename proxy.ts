import { NextRequest, NextResponse } from "next/server";
import { tokenExpired } from "@/lib/token";

const SESSION_COOKIE = "ytg_admin";
const PUBLIC_PATHS = ["/login", "/signout"];

/**
 * Optimistic check only: without a live-looking session cookie, go to the login page. The real check happens
 * in the API on every call (see lib/api.ts), so a forged or revoked cookie still gets nothing.
 */
export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return NextResponse.next();

  if (tokenExpired(req.cookies.get(SESSION_COOKIE)?.value)) {
    const login = new URL("/login", req.nextUrl);
    if (path !== "/") login.searchParams.set("next", path + req.nextUrl.search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
