import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { when } from "@/lib/format";
import { EVENT_SCHEMA_TYPES, MARKDOWN_HELP, siteAreaOptions, type Faq, type SiteEvent } from "@/lib/content";
import { copyEvent, deleteEvent, saveEvent } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";
import { FaqEditor, NewFaq } from "../../faqs/FaqEditor";

export const metadata: Metadata = { title: "Edit event" };

type Props = { params: Promise<{ id: string }> };

export default async function EditEventPage({ params }: Props) {
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  const { site, sites } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  let ev: SiteEvent | null = null;
  let faqs: Faq[] = [];
  if (!isNew) {
    try {
      ({ event: ev, faqs } = await api<{ event: SiteEvent; faqs: Faq[] }>(`/api/admin/content/events/${id}`));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
  }
  const e = ev;
  const siteId = e?.siteId ?? site.siteId;
  const otherSite = e && e.siteId !== site.siteId ? sites.find((s) => s.siteId === e.siteId) : undefined;
  const date = (s: string | null | undefined) => (s ? s.slice(0, 10) : "");
  const areas = await siteAreaOptions(siteId);

  return (
    <>
      <p className="small">
        <Link href="/events">‹ Events</Link>
      </p>
      <header className="page-head">
        <div>
          <h1>
            {e?.emoji} {e?.name ?? "New event"}
          </h1>
          <p className="muted">
            {e ? (
              <>
                /events/{e.slug} · updated {when(e.updatedAt)}
                {e.updatedBy ? ` by ${e.updatedBy}` : ""}
                {site.isActive && e.isActive && (
                  <>
                    {" · "}
                    <a href={`https://${site.domain}/events/${e.slug}`} target="_blank" rel="noreferrer">
                      View on {site.domain} ↗
                    </a>
                  </>
                )}
              </>
            ) : (
              `A new event for ${site.siteName}.`
            )}
          </p>
          {otherSite && <p className="warn small">This event belongs to {otherSite.siteName}, not the site chosen in the sidebar.</p>}
        </div>
        <SiteTag site={sites.find((s) => s.siteId === siteId) ?? site} />
      </header>

      <ActionForm action={saveEvent}>
        <input type="hidden" name="siteId" value={siteId} />
        {e && <input type="hidden" name="eventId" value={e.eventId} />}

        <section className="panel">
          <h2>Event</h2>
          <div className="form-grid">
            <label className="field">
              Name <small className="muted">used in lists, headings and Google</small>
              <input name="name" defaultValue={e?.name} maxLength={200} required />
            </label>
            <label className="field">
              Web address <small className="muted">/events/…</small>
              <input name="slug" defaultValue={e?.slug} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" required />
            </label>
            <label className="field">
              Tab label <small className="muted">short name in the events bar</small>
              <input name="shortName" defaultValue={e?.shortName ?? ""} maxLength={60} />
            </label>
            <label className="field">
              Emoji
              <input name="emoji" defaultValue={e?.emoji ?? ""} maxLength={16} className="input-num" />
            </label>
            <label className="field">
              Category <small className="muted">e.g. Triathlon</small>
              <input name="category" defaultValue={e?.category ?? ""} maxLength={60} />
            </label>
            <label className="field">
              Colour
              <input name="accent" type="color" defaultValue={e?.accent ?? "#f4830f"} />
            </label>
            <label className="field">
              Location on cards <small className="muted">e.g. Noosa Heads</small>
              <input name="locationLabel" defaultValue={e?.locationLabel ?? ""} maxLength={120} />
            </label>
            <label className="field">
              Sort order <small className="muted">for year-round events</small>
              <input name="sortOrder" type="number" defaultValue={e?.sortOrder ?? 100} className="input-num" />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="isActive" defaultChecked={e?.isActive ?? false} /> Live on the site
          </label>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Dates &amp; venue</h2>
            <span className="muted small">Leave both event dates empty for a year-round page. The event drops off lists the day after it ends.</span>
          </div>
          <div className="form-grid">
            <label className="field">
              Starts
              <input name="startDate" type="date" defaultValue={date(e?.startDate)} />
            </label>
            <label className="field">
              Ends
              <input name="endDate" type="date" defaultValue={date(e?.endDate)} />
            </label>
            <label className="field">
              Suggested check-in <small className="muted">for the live accommodation row</small>
              <input name="stayCheckIn" type="date" defaultValue={date(e?.stayCheckIn)} />
            </label>
            <label className="field">
              Suggested check-out
              <input name="stayCheckOut" type="date" defaultValue={date(e?.stayCheckOut)} />
            </label>
          </div>
          <div className="form-grid">
            <label className="field">
              Accommodation area
              <select name="areaSlug" defaultValue={e?.areaSlug ?? areas[0]?.value} required>
                {areas.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Venue <small className="muted">places to stay are sorted by distance from here</small>
              <input name="venueName" defaultValue={e?.venueName ?? ""} maxLength={120} required />
            </label>
            <label className="field">
              Latitude
              <input name="venueLat" type="number" step="0.000001" defaultValue={e?.venueLat ?? ""} required />
            </label>
            <label className="field">
              Longitude
              <input name="venueLon" type="number" step="0.000001" defaultValue={e?.venueLon ?? ""} required />
            </label>
          </div>
          <div className="form-grid">
            <label className="field">
              Official website
              <input name="officialUrl" type="url" defaultValue={e?.officialUrl ?? ""} maxLength={300} placeholder="https://" />
            </label>
            <label className="field">
              Instagram <small className="muted">handle, no @</small>
              <input name="instagram" defaultValue={e?.instagram ?? ""} maxLength={30} />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>Page text</h2>
          <label className="field">
            Heading <small className="muted">empty = the name</small>
            <input name="title" defaultValue={e?.title ?? ""} maxLength={200} />
          </label>
          <label className="field">
            Intro <small className="muted">the paragraph under the heading</small>
            <textarea name="intro" rows={3} defaultValue={e?.intro ?? ""} maxLength={2000} />
          </label>
          <label className="field">
            Card text <small className="muted">on /events and the home and destinations calendars</small>
            <textarea name="blurb" rows={3} defaultValue={e?.blurb ?? ""} maxLength={1000} />
          </label>
          <label className="field">
            Body <small className="muted">Markdown</small>
            <textarea name="body" rows={28} defaultValue={e?.body ?? ""} className="mono" style={{ width: "100%" }} />
          </label>
          <details className="source-row">
            <summary>Formatting help</summary>
            <pre className="pre small">{MARKDOWN_HELP}</pre>
          </details>
        </section>

        <section className="panel">
          <h2>Search engines &amp; sharing</h2>
          <div className="form-grid form-grid-wide">
            <label className="field">
              Browser / Google title <small className="muted">up to ~60 characters; empty = name + site name</small>
              <input name="metaTitle" defaultValue={e?.metaTitle ?? ""} maxLength={200} />
            </label>
            <label className="field">
              Social headline
              <input name="socialTitle" defaultValue={e?.socialTitle ?? ""} maxLength={200} />
            </label>
          </div>
          <label className="field">
            Meta description <small className="muted">~150–160 characters</small>
            <textarea name="metaDescription" rows={2} defaultValue={e?.metaDescription ?? ""} maxLength={400} />
          </label>
          <label className="field">
            Social description
            <textarea name="socialDescription" rows={2} defaultValue={e?.socialDescription ?? ""} maxLength={400} />
          </label>
          <label className="field">
            Keywords
            <input name="keywords" defaultValue={e?.keywords ?? ""} maxLength={500} />
          </label>
          <div className="form-grid">
            <label className="field">
              Google event type
              <select name="schemaType" defaultValue={e?.schemaType ?? "Event"}>
                {EVENT_SCHEMA_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Organiser
              <input name="organizerName" defaultValue={e?.organizerName ?? ""} maxLength={150} />
            </label>
            <label className="field">
              Organiser website
              <input name="organizerUrl" type="url" defaultValue={e?.organizerUrl ?? ""} maxLength={300} placeholder="https://" />
            </label>
            <label className="field">
              Content updated <small className="muted">set automatically when the text or dates change</small>
              <input name="contentUpdatedOn" type="date" defaultValue={date(e?.contentUpdatedOn)} />
            </label>
          </div>
          <label className="field">
            Description for Google <small className="muted">empty = the card text</small>
            <textarea name="schemaDescription" rows={2} defaultValue={e?.schemaDescription ?? ""} maxLength={600} />
          </label>
          <label className="field">
            Performers <small className="muted">one per line (music events)</small>
            <textarea name="performers" rows={4} defaultValue={e?.performers ?? ""} maxLength={2000} />
          </label>
        </section>

        <div className="form-actions">
          <Submit pending="Saving…">{e ? "Save event" : "Create event"}</Submit>
        </div>
      </ActionForm>

      {e && (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>Questions on this event ({faqs.length})</h2>
              <span className="muted small">Shown on the event page and given to Google as FAQ markup</span>
            </div>
            {faqs.map((f) => (
              <FaqEditor key={f.faqId} faq={f} />
            ))}
            <NewFaq siteId={e.siteId} pageKey={`event:${e.slug}`} />
          </section>

          <section className="panel narrow">
            <h2>Copy to another site</h2>
            <p className="muted small">Makes a switched-off copy (with its questions) on the other site.</p>
            <ActionForm action={copyEvent} className="form-inline">
              <input type="hidden" name="eventId" value={e.eventId} />
              <select name="toSiteId" defaultValue="" required>
                <option value="" disabled>
                  Choose a site
                </option>
                {sites
                  .filter((s) => s.siteId !== e.siteId)
                  .map((s) => (
                    <option key={s.siteId} value={s.siteId}>
                      {s.siteName}
                    </option>
                  ))}
              </select>
              <Submit pending="Copying…" variant="secondary">
                Copy
              </Submit>
            </ActionForm>
          </section>

          <ActionForm action={deleteEvent} inline confirm={`Delete "${e.name}" and its questions? This can't be undone.`} className="form-actions">
            <input type="hidden" name="eventId" value={e.eventId} />
            <Submit pending="Deleting…" variant="danger">
              Delete event
            </Submit>
          </ActionForm>
        </>
      )}
    </>
  );
}
