import { api, type AdminUser, type WorkItemCounts } from "@/lib/api";
import { signOut } from "@/app/actions";
import { Suspense } from "react";
import { currentSite } from "@/lib/site";
import { Nav } from "./Nav";
import { SiteSwitcher } from "./SiteSwitcher";

type Me = { user: AdminUser; environment: string; machine: string };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [me, { sites, site }, counts, events] = await Promise.all([
    api<Me>("/api/admin/auth/me"),
    currentSite(),
    // The badge is a nicety: don't break every page if the work items table isn't there yet (sql/024)
    api<WorkItemCounts>("/api/admin/work-items/counts").catch(() => null),
    api<{ pending: number }>("/api/admin/content/event-review/count").catch(() => null),
  ]);
  const isProd = me.environment === "PROD";

  return (
    <div className={`shell ${isProd ? "env-prod" : "env-dev"}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">Y</span>
          <span>
            YourTravelGuide <b>Admin</b>
          </span>
        </div>
        <div className={`env-badge ${isProd ? "is-prod" : "is-dev"}`} title={`API on ${me.machine}`}>
          {isProd ? "Production" : me.environment === "DEV" ? "Development" : me.environment}
        </div>
        {site && (
          <Suspense>
            <SiteSwitcher sites={sites} current={site.siteId} />
          </Suspense>
        )}
        <Nav openItems={counts ? counts.open + counts.inProgress : 0} pendingEvents={events?.pending ?? 0} />
        <div className="sidebar-foot">
          <div className="who">
            <b>{me.user.displayName}</b>
            <span>{me.user.email}</span>
          </div>
          <form action={signOut}>
            <button type="submit" className="btn btn-ghost btn-sm">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
