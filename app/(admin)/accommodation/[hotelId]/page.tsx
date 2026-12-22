import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiError, type HotelFacts, type HotelOtherSite, type HotelOverrideView, type Site } from "@/lib/api";
import { currentSite, siteName } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { hotelUrl, photo } from "@/lib/pins";
import { when } from "@/lib/format";
import {
  copyHotelOverride,
  discardHotelDraft,
  generateHotelDescription,
  publishHotelDraft,
  saveHotelDescription,
  saveHotelFacts,
} from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Edit accommodation" };

type Props = { params: Promise<{ hotelId: string }> };

const FACTS: { key: keyof HotelFacts; label: string; input: "stars" | "text" | "number" | "year"; help?: string }[] = [
  { key: "starRating", label: "Star rating", input: "stars" },
  { key: "accommodationType", label: "Property type", input: "text", help: "e.g. Hotel, Resort, Serviced apartment" },
  { key: "numberOfRooms", label: "Rooms", input: "number" },
  { key: "yearOpened", label: "Year opened", input: "year", help: "Recent years get the “New in” badge and a ranking boost" },
  { key: "yearRenovated", label: "Year renovated", input: "year" },
];

export default async function EditAccommodationPage({ params }: Props) {
  const { hotelId } = await params;
  const id = Number(hotelId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const { sites, site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  let data: { hotel: HotelOverrideView; webSearch: boolean; otherSites: HotelOtherSite[] };
  try {
    data = await api(`/api/admin/hotels/${id}/override?siteId=${site.siteId}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const { hotel: h, webSearch, otherSites } = data;
  const hidden = (
    <>
      <input type="hidden" name="siteId" value={site.siteId} />
      <input type="hidden" name="hotelId" value={h.hotelId} />
    </>
  );
  const img = photo(h.photo);

  return (
    <>
      <p className="small">
        <Link href="/accommodation">‹ Accommodation</Link>
      </p>
      <header className="page-head acc-head">
        {img && (
          // eslint-disable-next-line @next/next/no-img-element -- Agoda photo
          <img src={img} alt="" className="acc-photo" />
        )}
        <div>
          <h1>{h.name}</h1>
          <p className="muted">
            {[h.address, h.city].filter(Boolean).join(", ")} · Agoda #{h.hotelId}
            {h.reviewCount ? ` · ${h.reviewScore}/10 from ${h.reviewCount.toLocaleString()} reviews` : ""}
          </p>
          {!h.inLatestFeed && <p className="warn small">No longer in Agoda&apos;s feed, so the site doesn&apos;t show it.</p>}
          {site.isActive && (
            <p className="small">
              <a href={hotelUrl(site.domain, h.hotelId, h.name)} target="_blank" rel="noreferrer">
                View on {site.domain} ↗
              </a>
            </p>
          )}
        </div>
        <SiteTag site={site} />
      </header>

      <OtherSites sites={sites} site={site} others={otherSites} hidden={hidden} />

      {/* ── Facts ─────────────────────────────────────────────────────────── */}
      <section className="panel">
        <div className="panel-head">
          <h2>Details</h2>
          <span className="muted small">Ours only fill gaps: as soon as Agoda supplies a value, Agoda&apos;s is used. Empty a box to remove ours.</span>
        </div>
        <ActionForm action={saveHotelFacts}>
          {hidden}
          <table className="table fact-table">
            <thead>
              <tr>
                <th>Detail</th>
                <th>Agoda</th>
                <th>Ours</th>
                <th>Site shows</th>
              </tr>
            </thead>
            <tbody>
              {FACTS.map((f) => {
                const agoda = h.agoda[f.key];
                const ours = h.override[f.key];
                const shown = agoda ?? ours;
                return (
                  <tr key={f.key}>
                    <td>
                      <b>{f.label}</b>
                      {f.help && <div className="muted small">{f.help}</div>}
                    </td>
                    <td>{agoda ?? <span className="warn">Missing</span>}</td>
                    <td>
                      <FactInput f={f} value={ours} />
                      {agoda != null && ours != null && <div className="muted small">Not used while Agoda has a value</div>}
                    </td>
                    <td>{shown ?? <span className="muted">–</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="form-actions">
            <Submit pending="Saving…">Save details</Submit>
          </div>
        </ActionForm>
      </section>

      {/* ── AI draft ──────────────────────────────────────────────────────── */}
      <section className="panel">
        <div className="panel-head">
          <h2>AI description</h2>
          <span className="muted small">
            Free model, Australian English, family friendly.{" "}
            {webSearch ? "Includes a web search for facts and guest themes." : "Web research is off (no WebSearch:TavilyApiKey), so it writes from Agoda's data only."}
          </span>
        </div>
        {h.lastAiError && (
          <p className="form-msg is-error" style={{ marginBottom: 12 }}>
            Last attempt {h.lastAiAttemptAt ? when(h.lastAiAttemptAt) : ""}: {h.lastAiError}
          </p>
        )}
        {h.draftDescription ? (
          <div className="draft">
            <p className="muted small">
              Draft written {h.draftCreatedAt ? when(h.draftCreatedAt) : ""} by {h.draftModel ?? "the AI"}. Check it against the facts before publishing.
            </p>
            <Preview description={h.draftDescription} meta={h.draftMetaDescription} highlights={h.draftHighlights} />
            {h.draftSources.length > 0 && (
              <details className="small">
                <summary>Web sources used ({h.draftSources.length})</summary>
                <ul>
                  {h.draftSources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noreferrer nofollow">
                        {s.title || s.url}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <div className="form-actions">
              <ActionForm action={publishHotelDraft} inline>
                {hidden}
                <Submit pending="Publishing…">Publish draft</Submit>
              </ActionForm>
              <ActionForm action={discardHotelDraft} inline confirm="Discard this draft?">
                {hidden}
                <Submit variant="secondary" pending="Discarding…">
                  Discard
                </Submit>
              </ActionForm>
            </div>
            <p className="muted small">To tweak it, publish it and edit it in the box below.</p>
          </div>
        ) : (
          <p className="muted">No draft waiting.</p>
        )}
        <ActionForm action={generateHotelDescription} inline className="form-actions">
          {hidden}
          <Submit variant="secondary" name="publish" value="false" pending="Writing… (can take a few minutes)">
            {h.draftDescription ? "Write a new draft" : "Write a draft"}
          </Submit>
          <Submit variant="ghost" name="publish" value="true" pending="Writing… (can take a few minutes)" title="Skips the review step">
            Write and publish
          </Submit>
        </ActionForm>
      </section>

      {/* ── Published description ─────────────────────────────────────────── */}
      <section className="panel">
        <div className="panel-head">
          <h2>Published description</h2>
          <span className="muted small">
            {h.description
              ? `${h.descriptionSource === "ai" ? "AI-written" : "Written by hand"}, published ${h.publishedAt ? when(h.publishedAt) : ""}${h.updatedBy ? ` · last change by ${h.updatedBy}` : ""}`
              : "None yet: the site shows Agoda's description and a summary built from the details."}
          </span>
        </div>
        <ActionForm action={saveHotelDescription} confirm={undefined}>
          {hidden}
          <label className="field">
            Description
            <small className="muted">Plain text. Leave a blank line between paragraphs. Empty it and save to go back to Agoda&apos;s.</small>
            <textarea name="description" rows={12} defaultValue={h.description ?? ""} maxLength={8000} />
          </label>
          <label className="field">
            Meta description
            <small className="muted">What Google shows under the page title. Aim for 120–155 characters.</small>
            <input name="metaDescription" defaultValue={h.metaDescription ?? ""} maxLength={300} />
          </label>
          <label className="field">
            Highlights
            <small className="muted">One per line, shown as a short list on the hotel page.</small>
            <textarea name="highlights" rows={4} defaultValue={h.highlights.join("\n")} />
          </label>
          <div className="form-actions">
            <Submit pending="Saving…">Save and publish</Submit>
          </div>
        </ActionForm>
      </section>

      {h.agodaOverview && (
        <section className="panel">
          <details>
            <summary>
              <b>Agoda&apos;s description</b> <span className="muted small">(for reference)</span>
            </summary>
            <p className="pre">{h.agodaOverview}</p>
          </details>
        </section>
      )}
    </>
  );
}

/** What the other sites have for this place, with buttons to copy it onto the site being edited. */
function OtherSites({ sites, site, others, hidden }: { sites: Site[]; site: Site; others: HotelOtherSite[]; hidden: React.ReactNode }) {
  if (sites.length < 2) return null;
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Other sites</h2>
        <span className="muted small">
          {`Each site keeps its own details and description. Copying replaces what ${site.siteName} has (drafts aren't copied).`}
        </span>
      </div>
      {others.length === 0 ? (
        <p className="muted">No other site has saved anything for this place.</p>
      ) : (
        <ul className="other-sites">
          {others.map((o) => {
            const name = siteName(sites, o.siteId);
            const facts = FACTS.filter((f) => o.details[f.key] != null).map((f) => `${f.label}: ${o.details[f.key]}${f.key === "starRating" ? "★" : ""}`);
            const copy = (what: "details" | "description" | "all", label: string, variant: "secondary" | "ghost") => (
              <ActionForm action={copyHotelOverride} inline confirm={`Replace ${site.siteName}'s ${what === "all" ? "details and description" : what} with ${name}'s?`}>
                {hidden}
                <input type="hidden" name="fromSiteId" value={o.siteId} />
                <input type="hidden" name="fromSiteName" value={name} />
                <input type="hidden" name="what" value={what} />
                <Submit variant={variant} pending="Copying…">
                  {label}
                </Submit>
              </ActionForm>
            );
            return (
              <li key={o.siteId} className="other-site">
                <div className="other-site-head">
                  <b>{name}</b>
                  <span className="muted small">changed {when(o.updatedAt)}</span>
                </div>
                <p className="small">{facts.length ? facts.join(" · ") : <span className="muted">No detail corrections</span>}</p>
                {o.hasDescription ? (
                  <p className="small">
                    <span className="chip chip-succeeded">{o.descriptionSource === "ai" ? "AI description" : "Own description"}</span>{" "}
                    <span className="muted">{o.descriptionPreview}</span>
                  </p>
                ) : (
                  <p className="small muted">No description{o.hasDraft ? " published (has a draft)" : ""}</p>
                )}
                <div className="form-actions">
                  {o.hasDetails && o.hasDescription && copy("all", "Copy both", "secondary")}
                  {o.hasDetails && copy("details", "Copy details", o.hasDescription ? "ghost" : "secondary")}
                  {o.hasDescription && copy("description", "Copy description", o.hasDetails ? "ghost" : "secondary")}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function FactInput({ f, value }: { f: (typeof FACTS)[number]; value: string | number | null }) {
  const v = value ?? "";
  if (f.input === "stars")
    return (
      <select name={f.key} defaultValue={String(v)} aria-label={f.label}>
        <option value="">–</option>
        {[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((s) => (
          <option key={s} value={s}>
            {s} ★
          </option>
        ))}
      </select>
    );
  if (f.input === "text") return <input name={f.key} defaultValue={v} maxLength={100} aria-label={f.label} />;
  const year = new Date().getFullYear();
  return (
    <input
      name={f.key}
      type="number"
      defaultValue={v}
      aria-label={f.label}
      className="input-num"
      min={f.input === "year" ? 1800 : 1}
      max={f.input === "year" ? year + 3 : 5000}
    />
  );
}

function Preview({ description, meta, highlights }: { description: string; meta: string | null; highlights: string[] }) {
  return (
    <div className="preview">
      {description.split(/\n\s*\n/).map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {highlights.length > 0 && (
        <ul className="preview-highlights">
          {highlights.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      {meta && (
        <p className="muted small">
          <b>Meta description:</b> {meta} <span>({meta.length} characters)</span>
        </p>
      )}
    </div>
  );
}
