import type { Metadata } from "next";
import Link from "next/link";
import { api, type ExperienceListItem, type ExperienceMeta, type Paged } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { when } from "@/lib/format";

export const metadata: Metadata = { title: "Viator" };

const FILTERS = [
  { key: "all", label: "All active" },
  { key: "admin", label: "Admin text" },
  { key: "ai", label: "AI rewrite" },
  { key: "none", label: "Viator text only" },
  { key: "inactive", label: "Inactive" },
] as const;

type Search = { q?: string; filter?: string; tag?: string; loc?: string; page?: string };

export default async function ViatorPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  const filter = FILTERS.some((f) => f.key === sp.filter) ? sp.filter! : "all";
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const meta = await api<ExperienceMeta>(`/api/admin/experiences/meta?siteId=${site.siteId}`);
  const tag = meta.tagTypes.some((t) => t.code === sp.tag) ? sp.tag! : "";
  const loc = sp.loc === "unset" || sp.loc === "coast" || meta.areas.some((a) => a.slug === sp.loc) ? sp.loc! : "";
  const list = await api<Paged<ExperienceListItem>>(
    `/api/admin/experiences?siteId=${site.siteId}&filter=${filter}&page=${page}&pageSize=50${q ? `&q=${encodeURIComponent(q)}` : ""}` +
      `${tag ? `&tag=${tag}` : ""}${loc ? `&location=${loc}` : ""}`,
  );
  const tagByCode = new Map(meta.tagTypes.map((t) => [t.code, t]));
  const areaName = new Map(meta.areas.map((a) => [a.slug, a.name]));
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  const link = (over: Partial<Search>) => {
    const p = new URLSearchParams();
    const v = { q, filter, tag, loc, page: "1", ...over };
    if (v.q) p.set("q", v.q);
    if (v.filter !== "all") p.set("filter", v.filter);
    if (v.tag) p.set("tag", v.tag);
    if (v.loc) p.set("loc", v.loc);
    if (v.page !== "1") p.set("page", v.page);
    const s = p.toString();
    return `/viator${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Viator experiences</h1>
          <p className="muted">
            The title, description, tags and location {site.domain} uses for each experience. Every source is listed: Viator (1), AI rewrites (3) and
            admin text (4). Admin text is the one you add, change or delete here, and it beats the others.
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <section className="panel">
        <form className="search-row" action="/viator">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <input name="q" defaultValue={q} placeholder="Title or Viator product code" aria-label="Search experiences" className="input-grow" />
          <select name="tag" defaultValue={tag} aria-label="Tag">
            <option value="">Any tag</option>
            {meta.tagTypes.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name} ({t.usedCount})
              </option>
            ))}
          </select>
          <select name="loc" defaultValue={loc} aria-label="Location">
            <option value="">Any location</option>
            <option value="unset">Location not set</option>
            <option value="coast">Entire coast</option>
            {meta.areas.map((a) => (
              <option key={a.slug} value={a.slug}>
                {a.name} (incl. coast-wide)
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
          {(q || tag || loc) && (
            <Link href={link({ q: "", tag: "", loc: "" })} className="btn btn-ghost">
              Clear
            </Link>
          )}
        </form>
        <p className="small" style={{ marginTop: 10 }}>
          <Link href="/viator/tags" className="link">
            Manage tags ›
          </Link>
        </p>
        <div className="filter-group" style={{ marginTop: 12 }}>
          {FILTERS.map((f) => (
            <Link key={f.key} href={link({ filter: f.key })} className={`pill ${f.key === filter ? "is-active" : ""}`}>
              {f.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            {list.total.toLocaleString()} {list.total === 1 ? "experience" : "experiences"}
            {q ? <span className="muted small"> matching &ldquo;{q}&rdquo;</span> : null}
          </h2>
          <span className="muted small">Admin text first, then A–Z</span>
        </div>
        {list.items.length === 0 ? (
          <p className="muted">Nothing matches.</p>
        ) : (
          <ul className="hotel-results">
            {list.items.map((e) => (
              <li key={e.experienceId} className="acc-row">
                {e.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnails straight from Viator
                  <img src={e.photo} alt="" className="thumb" loading="lazy" />
                ) : (
                  <span className="thumb thumb-empty" aria-hidden="true">
                    ◎
                  </span>
                )}
                <div className="hotel-main">
                  <Link href={`/viator/${e.experienceId}`}>
                    <b>{e.effectiveTitle || e.viatorTitle || e.productCode}</b>
                  </Link>
                  <span className="muted small">
                    {e.productCode}
                    {" · "}
                    {e.location === "coast" ? "Entire coast" : e.location === "areas" ? e.areas.map((a) => areaName.get(a) ?? a).join(", ") : "Location not set"}
                    {e.effectiveTitle && e.viatorTitle && e.effectiveTitle !== e.viatorTitle ? ` · Viator: ${e.viatorTitle}` : ""}
                  </span>
                  {e.tags.length > 0 && (
                    <span className="tag-chips">
                      {e.tags.map((c) => (
                        <span key={c} className="tag-chip" style={{ background: tagByCode.get(c)?.color ?? "#475569" }}>
                          {tagByCode.get(c)?.name ?? c}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
                <div className="acc-tags">
                  {e.status !== "ACTIVE" && <span className="chip chip-failed">Inactive</span>}
                  {e.hasAdmin && <span className="chip chip-succeeded">Admin text</span>}
                  {e.hasAi && <span className="chip chip-running">AI rewrite</span>}
                  {!e.slug && <span className="chip chip-warning">No slug</span>}
                  {e.adminUpdatedAt && <span className="muted small">{when(e.adminUpdatedAt)}</span>}
                </div>
              </li>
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
