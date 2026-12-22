import type { Metadata } from "next";
import Link from "next/link";
import { api, type HotelOverrideList } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { photo } from "@/lib/pins";
import { when } from "@/lib/format";

export const metadata: Metadata = { title: "Accommodation" };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "missing-stars", label: "No star rating" },
  { key: "overrides", label: "With corrections" },
  { key: "undescribed", label: "No description" },
  { key: "drafts", label: "Drafts to review" },
  { key: "described", label: "Own description" },
] as const;

type Search = { q?: string; filter?: string; page?: string };

export default async function AccommodationPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  const filter = FILTERS.some((f) => f.key === sp.filter) ? sp.filter! : "all";
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const list = await api<HotelOverrideList>(
    `/api/admin/hotels/overrides?siteId=${site.siteId}&filter=${filter}&page=${page}&pageSize=50${q ? `&q=${encodeURIComponent(q)}` : ""}`,
  );
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  const link = (over: Partial<Search>) => {
    const p = new URLSearchParams();
    const v = { q, filter, page: "1", ...over };
    if (v.q) p.set("q", v.q);
    if (v.filter !== "all") p.set("filter", v.filter);
    if (v.page !== "1") p.set("page", v.page);
    const s = p.toString();
    return `/accommodation${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Accommodation</h1>
          <p className="muted">
            {!list.hasArea && (
              <>
                {site.siteName} has no Agoda area set (Sites:{site.siteId}:AgodaCityIds in the API settings), so every place in the feed is
                listed. Search to find one.{" "}
              </>
            )}
            Fill in details Agoda is missing (they apply until Agoda supplies its own) and write our own descriptions for {site.domain}.
            AI descriptions use the free models{list.webSearch ? " with web research" : ""} and are{" "}
            {list.autoPublish ? "published straight away by the nightly job" : "saved as drafts for you to review"}.
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <section className="panel">
        <form className="search-row" action="/accommodation">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <input name="q" defaultValue={q} placeholder="Hotel name, town or Agoda hotel id" aria-label="Search hotels" className="input-grow" />
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
          {q && (
            <Link href={link({ q: "" })} className="btn btn-ghost">
              Clear
            </Link>
          )}
        </form>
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
            {list.total.toLocaleString()} {list.total === 1 ? "place" : "places"}
            {q ? <span className="muted small"> matching &ldquo;{q}&rdquo;{list.total && list.hasArea ? ", site's area first" : ""}</span> : null}
          </h2>
          <span className="muted small">Most-reviewed first</span>
        </div>
        {list.items.length === 0 ? (
          <p className="muted">Nothing matches.</p>
        ) : (
          <ul className="hotel-results">
            {list.items.map((h) => (
              <li key={h.hotelId} className="acc-row">
                <Thumb src={photo(h.photo)} />
                <div className="hotel-main">
                  <Link href={`/accommodation/${h.hotelId}`}>
                    <b>{h.name}</b>
                  </Link>
                  <span className="muted small">
                    {[h.city, `#${h.hotelId}`].filter(Boolean).join(" · ")}
                    {h.reviews ? ` · ${h.ratingAverage ?? "–"}/10 from ${h.reviews.toLocaleString()} reviews` : " · no reviews yet"}
                  </span>
                  {h.lastAiError && <span className="warn small">Last AI attempt: {h.lastAiError}</span>}
                </div>
                <div className="acc-tags">
                  {h.starRating ? (
                    <span className="chip chip-skipped">{h.starRating}★ Agoda</span>
                  ) : h.overrideStars ? (
                    <span className="chip chip-running">{h.overrideStars}★ ours</span>
                  ) : (
                    <span className="chip chip-warning">No stars</span>
                  )}
                  {h.hasFactOverrides && <span className="chip chip-running">Corrected</span>}
                  {h.hasDescription && <span className="chip chip-succeeded">Own description</span>}
                  {h.hasDraft && <span className="chip chip-warning">Draft to review</span>}
                  {h.updatedAt && <span className="muted small">{when(h.updatedAt)}</span>}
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

function Thumb({ src }: { src: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnails straight from Agoda
    <img src={src} alt="" className="thumb" loading="lazy" />
  ) : (
    <span className="thumb thumb-empty" aria-hidden="true">
      ⌂
    </span>
  );
}
