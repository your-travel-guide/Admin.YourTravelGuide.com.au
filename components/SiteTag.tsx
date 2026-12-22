import type { Site } from "@/lib/api";

/** Page-header reminder of which site is being edited (switch it in the sidebar). */
export function SiteTag({ site }: { site: Site }) {
  return (
    <div className={`site-tag ${site.isActive ? "" : "is-soon"}`} title="Switch site in the sidebar">
      <span className="muted small">Editing</span>
      <b>{site.siteName}</b>
      <span className="small">{site.isActive ? site.domain : `${site.domain} · not live yet`}</span>
    </div>
  );
}
