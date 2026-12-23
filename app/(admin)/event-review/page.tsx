import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { when } from "@/lib/format";
import { approveEventChange, rejectEventChange, setWorkItemStatus } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Event review" };

type Proposal = {
  proposalId: number; siteId: number; siteName: string; domain: string; kind: "new" | "dates";
  eventId: number; eventName: string; currentStart: string | null; currentEnd: string | null;
  proposedStart: string; proposedEnd: string; summary: string | null; sourceUrl: string | null; foundBy: string | null; createdAt: string;
  slug: string | null; emoji: string | null; category: string | null; venueName: string | null; areaSlug: string | null;
  blurb: string | null; officialUrl: string | null; stayCheckIn: string | null; stayCheckOut: string | null;
};
type Waiting = { eventId: number; siteId: number; siteName: string; name: string; emoji: string | null; endDate: string | null; checkedAt: string | null; result: string | null };
type News = { id: number; siteId: number | null; siteName: string | null; title: string; details: string | null; link: string | null; priority: string; createdAt: string };

const day = (s: string | null) => (s ? s.slice(0, 10) : "");
const label = (s: string | null) =>
  s ? new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
const range = (a: string | null, b: string | null) => (day(a) === day(b) || !b ? label(a) : `${label(a)} – ${label(b)}`);

export default async function EventReviewPage() {
  const { proposals, waiting, news } = await api<{ proposals: Proposal[]; waiting: Waiting[]; news: News[] }>("/api/admin/content/event-review");
  const added = proposals.filter((p) => p.kind === "new");
  const dates = proposals.filter((p) => p.kind === "dates");

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Event review</h1>
          <p className="muted">
            Once a week is enough. The web watch searches each site&apos;s events weekly and checks finished events for their next dates. Nothing it
            finds changes the sites until you approve it here. This page covers every site.
          </p>
        </div>
      </header>

      <section className="panel">
        <div className="panel-head">
          <h2>
            New events <span className="count">{added.length}</span>
          </h2>
          <span className="muted small">Written by the AI from what it found and saved switched off. Approve to publish it; reject to delete the draft.</span>
        </div>
        {added.length === 0 ? (
          <p className="muted">No new events waiting.</p>
        ) : (
          <ul className="review-list">
            {added.map((p) => (
              <li key={p.proposalId} className="review-row">
                <div className="review-main">
                  <b>
                    {p.emoji} {p.eventName}
                  </b>
                  <span className="small">
                    <span className="review-site">{p.siteName}</span> · {range(p.proposedStart, p.proposedEnd)} · {p.venueName}
                    {p.category ? ` · ${p.category}` : ""}
                  </span>
                  {p.blurb && <span className="muted small">{p.blurb}</span>}
                  {p.summary && p.summary !== p.blurb && <span className="muted small">Why: {p.summary}</span>}
                  <span className="row-flags small">
                    {p.sourceUrl && (
                      <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="link">
                        Source ↗
                      </a>
                    )}
                    {p.officialUrl && (
                      <a href={p.officialUrl} target="_blank" rel="noreferrer" className="link">
                        Official site ↗
                      </a>
                    )}
                    <Link href={`/events/${p.eventId}`} className="link">
                      Read or edit the page
                    </Link>
                    <span className="muted">
                      found {when(p.createdAt)}
                      {p.foundBy ? ` by “${p.foundBy}”` : ""}
                    </span>
                  </span>
                </div>
                <Decide p={p} approveLabel="Approve & publish" rejectLabel="Reject" confirmReject={`Delete the draft for ${p.eventName}?`} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            Next dates for finished events <span className="count">{dates.length}</span>
          </h2>
          <span className="muted small">Approving moves the event to the new dates and updates the year in its titles and text.</span>
        </div>
        {dates.length === 0 ? (
          <p className="muted">No new dates waiting.</p>
        ) : (
          <ul className="review-list">
            {dates.map((p) => (
              <li key={p.proposalId} className="review-row">
                <div className="review-main">
                  <b>
                    {p.emoji} {p.eventName}
                  </b>
                  <span className="small">
                    <span className="review-site">{p.siteName}</span> · <s className="muted">{range(p.currentStart, p.currentEnd)}</s> →{" "}
                    <b>{range(p.proposedStart, p.proposedEnd)}</b>
                  </span>
                  {p.summary && <span className="muted small">{p.summary}</span>}
                  <span className="row-flags small">
                    {p.sourceUrl && (
                      <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="link">
                        Source ↗
                      </a>
                    )}
                    <Link href={`/events/${p.eventId}`} className="link">
                      Edit the event
                    </Link>
                  </span>
                </div>
                <Decide p={p} approveLabel="Approve dates" rejectLabel="Not right" />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            Other event news <span className="count">{news.length}</span>
          </h2>
          <span className="muted small">Changes to listed events the web watch spotted (new lineup, venue, cancelled). Update the event, then mark it done.</span>
        </div>
        {news.length === 0 ? (
          <p className="muted">Nothing else to look at.</p>
        ) : (
          <ul className="review-list">
            {news.map((n) => (
              <li key={n.id} className="review-row">
                <div className="review-main">
                  <b>{n.title}</b>
                  <span className="small">
                    {n.siteName && <span className="review-site">{n.siteName}</span>} {n.priority === "high" && <span className="warn">High</span>}
                  </span>
                  {n.details && <span className="muted small review-details">{n.details}</span>}
                  <span className="row-flags small">
                    {n.link && (
                      <a href={n.link} target="_blank" rel="noreferrer" className="link">
                        Source ↗
                      </a>
                    )}
                    <Link href={`/work-items/${n.id}`} className="link">
                      Open
                    </Link>
                  </span>
                </div>
                <div className="pin-buttons">
                  {(["done", "dismissed"] as const).map((status) => (
                    <ActionForm key={status} action={setWorkItemStatus} inline>
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="status" value={status} />
                      <Submit variant={status === "done" ? "secondary" : "ghost"} pending="…">
                        {status === "done" ? "Done" : "Dismiss"}
                      </Submit>
                    </ActionForm>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            Finished, waiting for next dates <span className="count">{waiting.length}</span>
          </h2>
          <span className="muted small">Checked weekly. Nothing to do unless an event isn&apos;t coming back: then switch it off on the Events page.</span>
        </div>
        {waiting.length === 0 ? (
          <p className="muted">No finished events.</p>
        ) : (
          <table className="table">
            <tbody>
              {waiting.map((w) => (
                <tr key={w.eventId}>
                  <td style={{ width: 32 }}>{w.emoji}</td>
                  <td>
                    <Link href={`/events/${w.eventId}`} className="link">
                      {w.name}
                    </Link>{" "}
                    <span className="muted small">{w.siteName}</span>
                  </td>
                  <td className="small">ended {label(w.endDate)}</td>
                  <td className="small muted">{w.checkedAt ? `${w.result ?? "checked"} (${when(w.checkedAt)})` : "not checked yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

function Decide({ p, approveLabel, rejectLabel, confirmReject }: { p: Proposal; approveLabel: string; rejectLabel: string; confirmReject?: string }) {
  return (
    <div className="pin-controls">
      <ActionForm action={approveEventChange} className="pin-add">
        <input type="hidden" name="id" value={p.proposalId} />
        <label className="small">
          From <input type="date" name="startDate" defaultValue={day(p.proposedStart)} required />
        </label>
        <label className="small">
          to <input type="date" name="endDate" defaultValue={day(p.proposedEnd)} required />
        </label>
        <Submit pending="Saving…">{approveLabel}</Submit>
      </ActionForm>
      <div className="pin-buttons">
        <ActionForm action={rejectEventChange} inline confirm={confirmReject}>
          <input type="hidden" name="id" value={p.proposalId} />
          <Submit variant="ghost" pending="…">
            {rejectLabel}
          </Submit>
        </ActionForm>
      </div>
    </div>
  );
}
