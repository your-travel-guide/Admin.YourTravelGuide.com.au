import type { Metadata } from "next";
import Link from "next/link";
import { api, type HotelLookup, type Pin } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { hotelUrl, photo, PIN_LABELS } from "@/lib/pins";
import { when } from "@/lib/format";
import { addPin, deletePin, setPinActive, updatePin } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Hotel pins" };

type Search = { q?: string };

export default async function PinsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  const q = (sp.q ?? "").trim();
  const [{ categories, items: pins }, results] = await Promise.all([
    api<{ categories: string[]; items: Pin[] }>(`/api/admin/pins?siteId=${site.siteId}`),
    q.length >= 2 ? api<HotelLookup[]>(`/api/admin/hotels/lookup?q=${encodeURIComponent(q)}&siteId=${site.siteId}&limit=15`) : Promise.resolve([]),
  ]);
  const pinnedAs = (hotelId: number) => pins.filter((p) => p.hotelId === hotelId).map((p) => p.category);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Hotel pins</h1>
          <p className="muted">
            Pinned hotels go to the top of their area under Recommended and get a badge on {site.domain}. Lower sort order shows first.
            Changes show on the site straight away once the site&apos;s refresh link is set up (each save says if it worked).
          </p>
          <p className="small">
            <Link href="/pins/suggestions" className="link">
              See suggested Family and Couples picks →
            </Link>
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <section className="panel">
        <div className="panel-head">
          <h2>Pin a hotel</h2>
        </div>
        <form className="search-row" action="/pins">
          <input
            name="q"
            defaultValue={q}
            placeholder="Hotel name or Agoda hotel id, e.g. Avani Mooloolaba"
            aria-label="Search hotels"
            className="input-grow"
          />
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>
        {q.length >= 2 && results.length === 0 && <p className="muted">No hotels in the Agoda feed match &ldquo;{q}&rdquo;.</p>}
        {results.length > 0 && (
          <ul className="hotel-results">
            {results.map((h) => {
              const already = pinnedAs(h.hotelId);
              return (
                <li key={h.hotelId} className="hotel-row">
                  <Thumb src={photo(h.photo)} />
                  <div className="hotel-main">
                    <b>{h.hotelName}</b>
                    <span className="muted small">
                      {[h.city, h.state, h.countryIso].filter(Boolean).join(", ")} · #{h.hotelId}
                      {h.type ? ` · ${h.type.split(",")[0]}` : ""}
                      {h.rooms && h.rooms > 1 ? ` · ${h.rooms} rooms` : ""}
                      {h.reviews ? ` · ${h.ratingAverage ?? "–"}/10 from ${h.reviews} reviews` : ""}
                    </span>
                    {!h.inSiteArea && <span className="muted small">Outside {site.siteName}&apos;s area, so it won&apos;t appear in its listings</span>}
                    {!h.inLatestFeed && <span className="warn small">No longer in Agoda&apos;s feed</span>}
                    {already.length > 0 && (
                      <span className="small ok">Already pinned: {already.map((c) => PIN_LABELS[c]?.label ?? c).join(", ")}</span>
                    )}
                  </div>
                  <ActionForm action={addPin} className="pin-add" resetOnSuccess>
                    <input type="hidden" name="siteId" value={site.siteId} />
                    <input type="hidden" name="hotelId" value={h.hotelId} />
                    <select name="category" aria-label="Category" defaultValue={categories.find((c) => !already.includes(c)) ?? categories[0]}>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {PIN_LABELS[c]?.emoji} {PIN_LABELS[c]?.label ?? c}
                        </option>
                      ))}
                    </select>
                    <input name="sortOrder" type="number" min={0} max={10000} defaultValue={100} aria-label="Sort order" className="input-num" />
                    <input name="note" maxLength={300} placeholder="Note shown on the site (optional)" aria-label="Note" className="input-grow" />
                    <Submit pending="Pinning…">Pin</Submit>
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {categories.map((category) => {
        const group = pins.filter((p) => p.category === category).sort((a, b) => a.sortOrder - b.sortOrder || a.hotelName.localeCompare(b.hotelName));
        const meta = PIN_LABELS[category];
        return (
          <section key={category} className="panel">
            <div className="panel-head">
              <h2>
                {meta?.emoji} {meta?.label ?? category} <span className="count">{group.length}</span>
              </h2>
              <span className="muted small">{meta?.help}</span>
            </div>
            {group.length === 0 ? (
              <p className="muted">Nothing pinned yet. Search above to add a hotel.</p>
            ) : (
              <ul className="pin-list">
                {group.map((p) => (
                  <PinRow key={p.id} pin={p} categories={categories} domain={site.domain} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}

function PinRow({ pin, categories, domain }: { pin: Pin; categories: string[]; domain: string }) {
  const dropped = pin.inLatestFeed === false || pin.inLatestFeed === null;
  return (
    <li className={`hotel-row pin-row ${!pin.isActive ? "is-hidden" : ""}`}>
      <Thumb src={photo(pin.photo)} />
      <div className="hotel-main">
        <b>{pin.hotelName || `Hotel #${pin.hotelId}`}</b>
        <span className="muted small">
          {pin.city ? `${pin.city} · ` : ""}#{pin.hotelId}
          {pin.reviews ? ` · ${pin.ratingAverage ?? "–"}/10 from ${pin.reviews} reviews` : ""} · updated {when(pin.updatedAt)}
        </span>
        <span className="row-flags">
          {!pin.isActive && <span className="flag">Hidden</span>}
          {dropped && <span className="warn small">Not in Agoda&apos;s latest feed, so it won&apos;t show on the site</span>}
          <a href={hotelUrl(domain, pin.hotelId, pin.hotelName)} target="_blank" rel="noreferrer" className="link small">
            View on site ↗
          </a>
        </span>
      </div>
      <div className="pin-controls">
        <ActionForm action={updatePin} className="pin-edit">
          <input type="hidden" name="id" value={pin.id} />
          <select name="category" defaultValue={pin.category} aria-label="Category">
            {categories.map((c) => (
              <option key={c} value={c}>
                {PIN_LABELS[c]?.emoji} {PIN_LABELS[c]?.label ?? c}
              </option>
            ))}
          </select>
          <input name="sortOrder" type="number" min={0} max={10000} defaultValue={pin.sortOrder} aria-label="Sort order" className="input-num" />
          <input name="note" maxLength={300} defaultValue={pin.note ?? ""} placeholder="Note (optional)" aria-label="Note" className="input-grow" />
          <Submit variant="secondary" pending="Saving…">
            Save
          </Submit>
        </ActionForm>
        <div className="pin-buttons">
          <ActionForm action={setPinActive} inline>
            <input type="hidden" name="id" value={pin.id} />
            <input type="hidden" name="isActive" value={String(!pin.isActive)} />
            <Submit variant="ghost" pending="…">
              {pin.isActive ? "Hide" : "Show"}
            </Submit>
          </ActionForm>
          <ActionForm action={deletePin} inline confirm={`Remove the ${PIN_LABELS[pin.category]?.label ?? pin.category} pin for ${pin.hotelName}?`}>
            <input type="hidden" name="id" value={pin.id} />
            <Submit variant="danger" pending="…">
              Remove
            </Submit>
          </ActionForm>
        </div>
      </div>
    </li>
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
