import type { Metadata } from "next";
import Link from "next/link";
import { api, type WorkItem, type WorkItemList } from "@/lib/api";
import { getSites, siteName } from "@/lib/site";
import { ago } from "@/lib/format";
import { AREAS, areaLabel, KINDS, PRIORITIES, STATUSES } from "@/lib/workItems";
import { createWorkItem, setWorkItemStatus } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Work items" };

type Search = { status?: string; kind?: string; area?: string; site?: string; q?: string; page?: string };

const STATUS_TABS = [
  { key: "open", label: "Open" },
  { key: "done", label: "Done" },
  { key: "dismissed", label: "Dismissed" },
  { key: "all", label: "All" },
];

export default async function WorkItemsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const status = STATUS_TABS.some((t) => t.key === sp.status) ? sp.status! : "open";
  const kind = sp.kind && sp.kind in KINDS ? sp.kind : "";
  const area = sp.area && AREAS.includes(sp.area) ? sp.area : "";
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const sites = await getSites();
  const site = sites.some((s) => String(s.siteId) === sp.site) ? sp.site! : "";

  const qs = new URLSearchParams({ status, page: String(page) });
  if (kind) qs.set("kind", kind);
  if (area) qs.set("area", area);
  if (site) qs.set("siteId", site);
  if (q) qs.set("q", q);
  const list = await api<WorkItemList>(`/api/admin/work-items?${qs}`);
  const { counts } = list;
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));

  const link = (over: Partial<Search>) => {
    const v = { status, kind, area, site, q, page: "1", ...over };
    const p = new URLSearchParams();
    if (v.status !== "open") p.set("status", v.status);
    if (v.kind) p.set("kind", v.kind);
    if (v.area) p.set("area", v.area);
    if (v.site) p.set("site", v.site);
    if (v.q) p.set("q", v.q);
    if (v.page !== "1") p.set("page", v.page);
    const s = p.toString();
    return `/work-items${s ? `?${s}` : ""}`;
  };
  const tabCount = (key: string) =>
    key === "open" ? counts.open + counts.inProgress : key === "done" ? counts.done : key === "dismissed" ? counts.dismissed : null;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Work items</h1>
          <p className="muted">
            Things to do, investigate or review. Add your own here; scheduled jobs (such as a future events monitor) flag changes here
            for you to review.
          </p>
        </div>
        <div className="wi-stats">
          <div>
            <b>{counts.open + counts.inProgress}</b>
            <span className="muted small">open</span>
          </div>
          <div className={counts.review ? "is-flag" : ""}>
            <b>{counts.review}</b>
            <span className="muted small">to review</span>
          </div>
        </div>
      </header>

      <section className="panel">
        <details className="wi-add" open={counts.open + counts.inProgress === 0}>
          <summary>
            <b>+ Add a work item</b>
          </summary>
          <ActionForm action={createWorkItem} className="wi-form" resetOnSuccess>
            <label className="field wi-wide">
              Title
              <input name="title" required maxLength={200} placeholder="e.g. Check the Noosa Festival dates for 2027" />
            </label>
            <label className="field">
              Type
              <select name="kind" defaultValue="todo">
                {Object.entries(KINDS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Priority
              <select name="priority" defaultValue="normal">
                {Object.entries(PRIORITIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Site
              <select name="siteId" defaultValue="">
                <option value="">All sites</option>
                {sites.map((s) => (
                  <option key={s.siteId} value={s.siteId}>
                    {s.siteName}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Area
              <select name="area" defaultValue="">
                <option value="">–</option>
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {areaLabel(a)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field wi-wide">
              Details <small className="muted">Optional</small>
              <textarea name="details" rows={3} maxLength={20000} />
            </label>
            <label className="field wi-wide">
              Link <small className="muted">Optional: a page to look at, e.g. https://sunshinecoast.travel/events or /accommodation/11870</small>
              <input name="link" maxLength={500} />
            </label>
            <div className="field field-end">
              <Submit pending="Adding…">Add</Submit>
            </div>
          </ActionForm>
        </details>
      </section>

      <section className="panel">
        <div className="filter-group">
          {STATUS_TABS.map((t) => (
            <Link key={t.key} href={link({ status: t.key })} className={`pill ${t.key === status ? "is-active" : ""}`}>
              {t.label}
              {tabCount(t.key) != null && <span className="wi-count">{tabCount(t.key)}</span>}
            </Link>
          ))}
        </div>
        <div className="filter-group" style={{ marginTop: 10 }}>
          <Link href={link({ kind: "" })} className={`pill ${!kind ? "is-active" : ""}`}>
            Any type
          </Link>
          {Object.entries(KINDS).map(([k, v]) => (
            <Link key={k} href={link({ kind: k })} className={`pill ${k === kind ? "is-active" : ""}`}>
              {v.icon} {v.label}
            </Link>
          ))}
          <span className="wi-sep" aria-hidden="true" />
          <Link href={link({ area: "" })} className={`pill ${!area ? "is-active" : ""}`}>
            Any area
          </Link>
          {AREAS.map((a) => (
            <Link key={a} href={link({ area: a })} className={`pill ${a === area ? "is-active" : ""}`}>
              {areaLabel(a)}
            </Link>
          ))}
        </div>
        {sites.length > 1 && (
          <div className="filter-group" style={{ marginTop: 10 }}>
            <Link href={link({ site: "" })} className={`pill ${!site ? "is-active" : ""}`}>
              Any site
            </Link>
            {sites.map((s) => (
              <Link key={s.siteId} href={link({ site: String(s.siteId) })} className={`pill ${String(s.siteId) === site ? "is-active" : ""}`}>
                {s.siteName}
              </Link>
            ))}
            {site && <span className="muted small">Includes items for all sites</span>}
          </div>
        )}
        <form className="search-row" action="/work-items" style={{ marginTop: 12 }}>
          {status !== "open" && <input type="hidden" name="status" value={status} />}
          {kind && <input type="hidden" name="kind" value={kind} />}
          {area && <input type="hidden" name="area" value={area} />}
          {site && <input type="hidden" name="site" value={site} />}
          <input name="q" defaultValue={q} placeholder="Search titles and details, or #id" aria-label="Search work items" className="input-grow" />
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
          {q && (
            <Link href={link({ q: "" })} className="btn btn-ghost">
              Clear
            </Link>
          )}
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            {list.total} {list.total === 1 ? "item" : "items"}
          </h2>
          <span className="muted small">{status === "open" ? "High priority first, then most recently changed" : "Most recent first"}</span>
        </div>
        {list.items.length === 0 ? (
          <p className="muted">{status === "open" && !kind && !area && !site && !q ? "Nothing open. Nice." : "Nothing matches."}</p>
        ) : (
          <ul className="wi-list">
            {list.items.map((i) => (
              <Row key={i.id} item={i} site={i.siteId ? siteName(sites, i.siteId) : null} />
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="pager" aria-label="Pages">
            {page > 1 && (
              <Link href={link({ page: String(page - 1) })} className="btn btn-secondary btn-sm">
                ‹ Previous
              </Link>
            )}
            <span className="muted small">
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link href={link({ page: String(page + 1) })} className="btn btn-secondary btn-sm">
                Next ›
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}

function Row({ item: i, site }: { item: WorkItem; site: string | null }) {
  const closed = i.status === "done" || i.status === "dismissed";
  const k = KINDS[i.kind];
  const quick = (status: WorkItem["status"], label: string, variant: "secondary" | "ghost") => (
    <ActionForm action={setWorkItemStatus} inline>
      <input type="hidden" name="id" value={i.id} />
      <input type="hidden" name="status" value={status} />
      <Submit variant={variant} pending="…">
        {label}
      </Submit>
    </ActionForm>
  );
  return (
    <li className={`wi-row prio-${i.priority} ${closed ? "is-closed" : ""}`}>
      <span className={`wi-kind ${k.chip}`} title={k.label} aria-label={k.label}>
        {k.icon}
      </span>
      <div className="wi-main">
        <Link href={`/work-items/${i.id}`} className="wi-title">
          {i.title}
        </Link>
        <div className="wi-meta small">
          <span className="muted">#{i.id}</span>
          <span className={`chip ${STATUSES[i.status].chip}`}>{STATUSES[i.status].label}</span>
          {i.priority !== "normal" && <span className={`chip ${i.priority === "high" ? "chip-failed" : "chip-skipped"}`}>{PRIORITIES[i.priority]}</span>}
          {i.area && <span className="chip chip-skipped">{areaLabel(i.area)}</span>}
          <span className="muted">{site ?? "All sites"}</span>
          <span className="muted">
            {i.source === "manual" ? `by ${i.createdBy}` : `flagged by ${i.source}${i.timesFlagged > 1 ? ` (${i.timesFlagged}×)` : ""}`}
          </span>
          <span className="muted">{closed && i.resolvedAt ? `closed ${ago(i.resolvedAt)}` : `updated ${ago(i.updatedAt)}`}</span>
        </div>
        {i.details && <p className="wi-details small">{i.details.length > 240 ? `${i.details.slice(0, 240).trimEnd()}…` : i.details}</p>}
        {closed && i.resolution && <p className="small muted">Note: {i.resolution}</p>}
      </div>
      <div className="wi-actions">
        {closed ? (
          quick("open", "Reopen", "ghost")
        ) : (
          <>
            {quick("done", "Done", "secondary")}
            {i.status === "open" && quick("in-progress", "Start", "ghost")}
            {quick("dismissed", "Dismiss", "ghost")}
          </>
        )}
      </div>
    </li>
  );
}
