import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { when } from "@/lib/format";
import type { SiteEvent } from "@/lib/content";

export const metadata: Metadata = { title: "Events" };

/** Today on the Sunshine Coast (yyyy-MM-dd); events finish the day after their end date. */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Brisbane" }).format(new Date());
const d = (s: string | null) => (s ? s.slice(0, 10) : null);
const label = (s: string | null) =>
  s ? new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

export default async function EventsPage() {
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const events = await api<SiteEvent[]>(`/api/admin/content/events?siteId=${site.siteId}`);
  const now = today();
  const finished = (e: SiteEvent) => !!e.endDate && d(e.endDate)! < now;
  const groups = [
    { title: "Upcoming & on now", list: events.filter((e) => e.startDate && !finished(e)) },
    { title: "Year round", list: events.filter((e) => !e.startDate) },
    { title: "Finished: update the dates when next year's are announced", list: events.filter(finished) },
  ].filter((g) => g.list.length);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Events</h1>
          <p className="muted">
            The event pages on {site.domain}/events. Finished events drop off the site&apos;s lists the day after they end but keep their
            page; roll them over by changing the dates (and any dates in the text).
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <p>
        <Link href="/events/new" className="btn btn-primary">
          + New event
        </Link>
      </p>

      {events.length === 0 && <p className="muted">No events for this site yet.</p>}
      {groups.map((g) => (
        <section className="panel" key={g.title}>
          <div className="panel-head">
            <h2>
              {g.title} <span className="muted small">({g.list.length})</span>
            </h2>
          </div>
          <table className="table">
            <tbody>
              {g.list.map((e) => (
                <tr key={e.eventId}>
                  <td style={{ width: 32 }}>{e.emoji}</td>
                  <td>
                    <Link href={`/events/${e.eventId}`} className="link">
                      <b>{e.name}</b>
                    </Link>
                    <div className="muted small">/events/{e.slug}</div>
                  </td>
                  <td className="small nowrap">
                    {e.startDate ? (e.startDate === e.endDate ? label(e.startDate) : `${label(e.startDate)} – ${label(e.endDate)}`) : "Year round"}
                  </td>
                  <td className="small nowrap">
                    {e.category && (
                      <span className="tag-chip" style={{ background: e.accent }}>
                        {e.category}
                      </span>
                    )}{" "}
                    {!e.isActive && <span className="chip chip-skipped">Off</span>}
                  </td>
                  <td className="muted small nowrap">
                    Updated {when(e.updatedAt)}
                    {e.updatedBy ? ` by ${e.updatedBy}` : ""}
                  </td>
                  <td className="small nowrap">
                    {site.isActive && e.isActive && (
                      <a href={`https://${site.domain}/events/${e.slug}`} target="_blank" rel="noreferrer">
                        View ↗
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </>
  );
}
