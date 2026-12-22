import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { api, type Site } from "./api";

/** Remembers which site the admin is working on (set by the switcher in the sidebar). */
export const SITE_COOKIE = "ytg_admin_site";

/** Every site, live ones first (one API call per request). */
export const getSites = cache(() => api<Site[]>("/api/admin/sites"));

/** The site being edited: the one chosen in the sidebar, else the first live site. */
export const currentSite = cache(async (): Promise<{ sites: Site[]; site: Site | undefined }> => {
  const sites = await getSites();
  const chosen = (await cookies()).get(SITE_COOKIE)?.value;
  const site = sites.find((s) => String(s.siteId) === chosen) ?? sites.find((s) => s.isActive) ?? sites[0];
  return { sites, site };
});

export const siteName = (sites: Site[], siteId: number) => sites.find((s) => s.siteId === siteId)?.siteName ?? `Site ${siteId}`;
