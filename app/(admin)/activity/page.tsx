import type { Metadata } from "next";
import Link from "next/link";
import { api, type AuditEntry, type Paged } from "@/lib/api";
import { when } from "@/lib/format";

export const metadata: Metadata = { title: "Activity log" };

const FILTERS: [string, string][] = [
  ["", "Everything"],
  ["login", "Sign-ins"],
  ["jobs", "Job runs"],
  ["pin", "Pins"],
  ["user", "Users"],
];

const LABELS: Record<string, string> = {
  login: "Signed in",
  "login-failed": "Failed sign-in",
  "login-locked": "Sign-in while locked",
  "jobs.run": "Started jobs",
  "jobs.test-email": "Sent test email",
  "pin.save": "Pinned hotel",
  "pin.update": "Changed pin",
  "pin.delete": "Removed pin",
  "user.create": "Added user",
  "user.update": "Changed user",
  "user.reset-password": "Reset password",
  "user.bootstrap": "First account created",
  "password.change": "Changed own password",
  "signout.everywhere": "Signed out everywhere",
};

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ action?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const action = sp.action ?? "";
  const log = await api<Paged<AuditEntry>>(`/api/admin/audit?page=${page}&pageSize=50${action ? `&action=${encodeURIComponent(action)}` : ""}`);
  const pages = Math.max(1, Math.ceil(log.total / log.pageSize));
  const href = (p: number, a = action) => `/activity?${new URLSearchParams({ ...(a ? { action: a } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Activity log</h1>
          <p className="muted">Who did what in this admin site, newest first.</p>
        </div>
      </header>
      <section className="filters">
        <div className="filter-group">
          {FILTERS.map(([value, label]) => (
            <Link key={value} href={href(1, value)} className={`pill ${action === value ? "is-active" : ""}`}>
              {label}
            </Link>
          ))}
        </div>
      </section>
      <section className="panel">
        {log.items.length === 0 ? (
          <p className="muted">Nothing recorded yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>What</th>
                <th>Details</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {log.items.map((e) => (
                <tr key={e.id} className={e.action.startsWith("login-") ? "is-warn-row" : undefined}>
                  <td className="nowrap">{when(e.at)}</td>
                  <td>{e.userEmail ?? "—"}</td>
                  <td>{LABELS[e.action] ?? e.action}</td>
                  <td>
                    {e.target}
                    {e.details && <div className="muted small">{e.details}</div>}
                  </td>
                  <td className="muted small mono">{e.ipAddress ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {pages > 1 && (
          <nav className="pager" aria-label="Pages">
            {page > 1 ? <Link href={href(page - 1)}>← Newer</Link> : <span />}
            <span className="muted small">
              Page {page} of {pages}
            </span>
            {page < pages ? <Link href={href(page + 1)}>Older →</Link> : <span />}
          </nav>
        )}
      </section>
    </>
  );
}
