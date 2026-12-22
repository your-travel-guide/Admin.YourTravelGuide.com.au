import "server-only";
import { cookies } from "next/headers";

/**
 * The admin session is the API's signed token (from POST /api/admin/auth/login), kept in an httpOnly cookie.
 * The admin site never trusts the token itself: every page and action sends it to the API, which checks the
 * signature, expiry and account on each call. The site only decodes the expiry to skip pointless calls.
 */
export const SESSION_COOKIE = "ytg_admin";

export async function setSession(token: string, expiresAt: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}
