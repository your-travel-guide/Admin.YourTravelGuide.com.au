/**
 * Reads the expiry from a JWT without verifying it — only for the proxy's quick "is there a live session?" check.
 * The API verifies the signature on every real call.
 */
export function tokenExpired(token: string | undefined | null): boolean {
  if (!token) return true;
  try {
    const payload = token.split(".")[1];
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.exp !== "number" || json.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
