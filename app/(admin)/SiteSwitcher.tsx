"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { Site } from "@/lib/api";
import { chooseSite } from "@/app/actions";

/** Sidebar picker for the site being edited. Changing it saves the choice and reloads the current page for that site. */
export function SiteSwitcher({ sites, current }: { sites: Site[]; current: number }) {
  const path = usePathname();
  const params = useSearchParams();
  const back = params.size ? `${path}?${params}` : path;
  const site = sites.find((s) => s.siteId === current);

  return (
    <form action={chooseSite} className="site-switch">
      <label htmlFor="site-switch">Editing site</label>
      <select
        id="site-switch"
        name="siteId"
        key={current}
        defaultValue={String(current)}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {[
          { label: "Live", items: sites.filter((s) => s.isActive) },
          { label: "Not live yet", items: sites.filter((s) => !s.isActive) },
        ]
          .filter((g) => g.items.length > 0)
          .map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.items.map((s) => (
                <option key={s.siteId} value={s.siteId}>
                  {s.siteName}
                </option>
              ))}
            </optgroup>
          ))}
      </select>
      {site && (
        <span className="site-switch-domain">
          {site.domain}
          {!site.isActive && <span className="site-switch-soon">Not live yet</span>}
        </span>
      )}
      <input type="hidden" name="back" value={back} />
      <noscript>
        <button type="submit" className="btn btn-ghost btn-sm">
          Switch
        </button>
      </noscript>
    </form>
  );
}
