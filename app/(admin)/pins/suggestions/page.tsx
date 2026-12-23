import type { Metadata } from "next";
import Link from "next/link";
import { api, type PinSuggestion } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { hotelUrl, photo, PIN_LABELS } from "@/lib/pins";
import { when } from "@/lib/format";
import { addPin, dismissPinSuggestion, restorePinSuggestion } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Pin suggestions" };

const CATEGORIES = ["family", "couples"] as const;
const RATINGS = ["8", "8.5", "9"];
const REVIEWS = ["10", "50", "200"];

type Search = { category?: string; show?: string; rating?: string; reviews?: string };

export default async function PinSuggestionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  const category = CATEGORIES.find((c) => c === sp.category) ?? "family";
  const dismissed = sp.show === "dismissed";
  const rating = RATINGS.includes(sp.rating ?? "") ? sp.rating! : "8";
  const reviews = REVIEWS.includes(sp.reviews ?? "") ? sp.reviews! : "10";
  const q = new URLSearchParams({ siteId: String(site.siteId), category, minRating: rating, minReviews: reviews, dismissed: String(dismissed), limit: "40" });
  const { items, hasArea } = await api<{ items: PinSuggestion[]; hasArea: boolean }>(`/api/admin/pins/suggestions?${q}`);

  const link = (change: Partial<Search>) => {
    const next = { category, show: dismissed ? "dismissed" : undefined, rating, reviews, ...change };
    const p = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]));
    return `/pins/suggestions?${p}`;
  };
  const meta = PIN_LABELS[category];

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Pin suggestions</h1>
          <p className="muted">
            Properties in {site.siteName}&apos;s area that look like good Family or Couples picks, scored from their type, stars, reviews and the
            facilities Agoda lists. They&apos;re only suggestions: check each one, edit the note, then approve it to pin it (it shows on {site.domain}{" "}
            straight away) or dismiss it so it isn&apos;t suggested again. Hotels already pinned in the category are left out.
          </p>
          <p className="small">
            <Link href="/pins" className="link">
              ← Hotel pins
            </Link>
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <section className="filters">
        <div className="filter-group">
          <span className="filter-label">Pick</span>
          {CATEGORIES.map((c) => (
            <Link key={c} href={link({ category: c })} className={`pill ${category === c ? "is-active" : ""}`}>
              {PIN_LABELS[c]?.emoji} {PIN_LABELS[c]?.label ?? c}
            </Link>
          ))}
        </div>
        <div className="filter-group">
          <span className="filter-label">Show</span>
          <Link href={link({ show: undefined })} className={`pill ${!dismissed ? "is-active" : ""}`}>
            Suggestions
          </Link>
          <Link href={link({ show: "dismissed" })} className={`pill ${dismissed ? "is-active" : ""}`}>
            Dismissed
          </Link>
        </div>
        <div className="filter-group">
          <span className="filter-label">Rating</span>
          {RATINGS.map((r) => (
            <Link key={r} href={link({ rating: r })} className={`pill ${rating === r ? "is-active" : ""}`}>
              {r}+
            </Link>
          ))}
        </div>
        <div className="filter-group">
          <span className="filter-label">Reviews</span>
          {REVIEWS.map((r) => (
            <Link key={r} href={link({ reviews: r })} className={`pill ${reviews === r ? "is-active" : ""}`}>
              {r}+
            </Link>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            {meta?.emoji} {dismissed ? `Dismissed ${meta?.label ?? category} suggestions` : `Suggested ${meta?.label ?? category}s`}{" "}
            <span className="count">{items.length}</span>
          </h2>
          <span className="muted small">Best match first. Higher score = more family/couples signals plus better reviews.</span>
        </div>
        {!hasArea ? (
          <p className="muted">This site has no Agoda cities set up (Sites:{site.siteId}:AgodaCityIds on the API), so there&apos;s nothing to suggest.</p>
        ) : items.length === 0 ? (
          <p className="muted">{dismissed ? "Nothing dismissed for this pick." : "No more suggestions at this rating and review count. Try a lower rating or fewer reviews."}</p>
        ) : (
          <ul className="hotel-results">
            {items.map((h) => (
              <li key={h.hotelId} className="hotel-row">
                <Thumb src={photo(h.photo)} />
                <div className="hotel-main">
                  <b>{h.hotelName}</b>
                  <span className="muted small">
                    {[h.city, h.type, h.starRating ? `${h.starRating}★` : null, h.rooms && h.rooms > 1 ? `${h.rooms} rooms` : null].filter(Boolean).join(" · ")}
                    {h.reviews ? ` · ${h.ratingAverage ?? "–"}/10 from ${h.reviews} reviews` : ""}
                  </span>
                  <span className="suggest-reasons">
                    <span className="suggest-score" title="Suggestion score">
                      {h.score}
                    </span>
                    {h.reasons.map((r) => (
                      <span key={r} className="suggest-reason">
                        {r}
                      </span>
                    ))}
                  </span>
                  <span className="row-flags">
                    {h.pinnedAs.length > 0 && (
                      <span className="small ok">Already pinned: {h.pinnedAs.map((c) => PIN_LABELS[c]?.label ?? c).join(", ")}</span>
                    )}
                    {h.dismissedAt && <span className="muted small">Dismissed {when(h.dismissedAt)}</span>}
                    <a href={hotelUrl(site.domain, h.hotelId, h.hotelName)} target="_blank" rel="noreferrer" className="link small">
                      View on site ↗
                    </a>
                  </span>
                </div>
                <div className="pin-controls">
                  <ActionForm action={addPin} className="pin-add">
                    <input type="hidden" name="siteId" value={site.siteId} />
                    <input type="hidden" name="hotelId" value={h.hotelId} />
                    <input type="hidden" name="category" value={category} />
                    <input name="sortOrder" type="number" min={0} max={10000} defaultValue={100} aria-label="Sort order" className="input-num" />
                    <input
                      name="note"
                      maxLength={300}
                      defaultValue={h.suggestedNote}
                      placeholder="Note shown on the site (optional)"
                      aria-label="Note"
                      className="input-grow"
                    />
                    <Submit pending="Pinning…">Approve</Submit>
                  </ActionForm>
                  <div className="pin-buttons">
                    <ActionForm action={dismissed ? restorePinSuggestion : dismissPinSuggestion} inline>
                      <input type="hidden" name="siteId" value={site.siteId} />
                      <input type="hidden" name="hotelId" value={h.hotelId} />
                      <input type="hidden" name="category" value={category} />
                      <input type="hidden" name="hotelName" value={h.hotelName} />
                      <Submit variant="ghost" pending="…">
                        {dismissed ? "Suggest again" : "Dismiss"}
                      </Submit>
                    </ActionForm>
                  </div>
                </div>
              </li>
            ))}
          </ul>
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
      ★
    </span>
  );
}
