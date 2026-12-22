import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ADMIN_DATA_SOURCE, api, ApiError, type ExperienceMeta, type ExperienceOverrideRow, type ExperienceView } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { when } from "@/lib/format";
import { deleteExperienceOverride, saveExperienceOverride, saveExperienceTags } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Edit experience" };

type Props = { params: Promise<{ experienceId: string }> };

export default async function EditExperiencePage({ params }: Props) {
  const { experienceId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(experienceId)) notFound();

  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  let data: ExperienceView;
  let meta: ExperienceMeta;
  try {
    [data, meta] = await Promise.all([
      api<ExperienceView>(`/api/admin/experiences/${experienceId}?siteId=${site.siteId}`),
      api<ExperienceMeta>(`/api/admin/experiences/meta?siteId=${site.siteId}`),
    ]);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const { product: p, rows, tags } = data;
  const tagTypes = meta.tagTypes.filter((t) => t.isActive || tags.tagTypeIds.includes(t.tagTypeId));
  const mine = rows.find((r) => r.dataSourceId === ADMIN_DATA_SOURCE);
  const shown = rows[0];
  const viatorSlug = rows.find((r) => r.dataSourceId === 1)?.slug ?? shown?.slug;
  // Pre-fill a new admin row with what the site shows now, so you only change what you need
  const start = mine ?? shown;
  const hidden = (
    <>
      <input type="hidden" name="siteId" value={site.siteId} />
      <input type="hidden" name="experienceId" value={p.experienceId} />
    </>
  );

  return (
    <>
      <p className="small">
        <Link href="/viator">‹ Viator experiences</Link>
      </p>
      <header className="page-head acc-head">
        {p.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- Viator photo
          <img src={p.photo} alt="" className="acc-photo" />
        )}
        <div>
          <h1>{shown?.title || p.title}</h1>
          <p className="muted">
            {p.productCode} · Viator status {p.status ?? "unknown"} · the site shows the <b>{data.shownSource}</b> text
          </p>
          <p className="small">
            {site.isActive && viatorSlug && (
              <>
                <a href={`https://${site.domain}/experiences/${viatorSlug}`} target="_blank" rel="noreferrer">
                  View on {site.domain} ↗
                </a>
                {" · "}
              </>
            )}
            {p.productUrl && (
              <a href={p.productUrl} target="_blank" rel="noreferrer">
                View on Viator ↗
              </a>
            )}
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <section className="panel">
        <div className="panel-head">
          <h2>Tags &amp; location</h2>
          <span className="muted small">
            For {site.siteName} only.{" "}
            <Link href="/viator/tags" className="link">
              Manage tags
            </Link>
          </span>
        </div>
        <ActionForm action={saveExperienceTags}>
          {hidden}
          <fieldset className="fieldset">
            <legend>Tags</legend>
            <div className="check-group">
              {tagTypes.map((t) => (
                <label key={t.tagTypeId} className="check" title={t.description ?? undefined}>
                  <input type="checkbox" name="tagTypeId" value={t.tagTypeId} defaultChecked={tags.tagTypeIds.includes(t.tagTypeId)} />
                  <span className="tag-chip" style={{ background: t.color ?? "#475569" }}>
                    {t.name}
                  </span>
                  {!t.isActive && <span className="muted small">(inactive)</span>}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="fieldset">
            <legend>Where it applies</legend>
            <label className="check">
              <input type="radio" name="location" value="unset" defaultChecked={tags.location === "unset"} /> Not set: matched by the town names in
              its text (as before)
            </label>
            <br />
            <label className="check">
              <input type="radio" name="location" value="coast" defaultChecked={tags.location === "coast"} /> Entire {site.siteName}: shown on
              every area page
            </label>
            <br />
            <label className="check">
              <input type="radio" name="location" value="areas" defaultChecked={tags.location === "areas"} /> Only these areas:
            </label>
            <div className="area-pick check-group">
              {meta.areas.length === 0 ? (
                <span className="muted small">This site has no areas yet (dbo.SiteArea).</span>
              ) : (
                meta.areas.map((a) => (
                  <label key={a.slug} className="check">
                    <input type="checkbox" name="area" value={a.slug} defaultChecked={tags.areas.includes(a.slug)} /> {a.name}
                  </label>
                ))
              )}
            </div>
            {tags.locationUpdatedAt && (
              <small className="muted">
                Location set {when(tags.locationUpdatedAt)}
                {tags.locationUpdatedBy ? ` by ${tags.locationUpdatedBy}` : ""}
              </small>
            )}
          </fieldset>
          <div className="form-actions">
            <Submit pending="Saving…">Save tags &amp; location</Submit>
          </div>
        </ActionForm>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Admin text (data source 4)</h2>
          <span className="muted small">
            {mine ? `Saved ${when(mine.lastUpdated)}. It's what the site shows.` : "None yet. Saving adds it and the site switches to it."}
          </span>
        </div>
        <ActionForm action={saveExperienceOverride}>
          {hidden}
          <label className="field">
            Title
            <input name="title" defaultValue={start?.title ?? p.title ?? ""} maxLength={750} required />
          </label>
          <label className="field">
            Description
            <small className="muted">
              Leave it empty to use the AI or Viator description. The web address stays {viatorSlug ? <code>/experiences/{viatorSlug}</code> : "the same"}.
            </small>
            <textarea name="description" rows={14} defaultValue={start?.description ?? p.description ?? ""} maxLength={20000} />
          </label>
          <div className="form-actions">
            <Submit pending="Saving…">{mine ? "Save changes" : "Add admin text"}</Submit>
          </div>
        </ActionForm>
        {mine && (
          <ActionForm action={deleteExperienceOverride} inline confirm="Delete the admin text? The site goes back to the next source." className="form-actions">
            {hidden}
            <Submit pending="Deleting…" variant="danger">
              Delete admin text
            </Submit>
          </ActionForm>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Every source for {site.siteName}</h2>
          <span className="muted small">Highest first: the top one is what the site shows. Read-only apart from admin text.</span>
        </div>
        {rows.length === 0 ? (
          <p className="muted">No rows in dbo.ExperienceOverride for this site yet. The site uses Viator&apos;s own text.</p>
        ) : (
          rows.map((r, i) => <SourceRow key={r.experienceOverrideId} row={r} shown={i === 0} />)
        )}
        <details className="source-row">
          <summary>
            <b>Viator feed</b> <span className="muted small">(Viator.Products, before any override)</span>
          </summary>
          <p>
            <b>{p.title}</b>
          </p>
          <p className="pre-wrap small">{p.description ?? "No description."}</p>
        </details>
      </section>
    </>
  );
}

function SourceRow({ row: r, shown }: { row: ExperienceOverrideRow; shown: boolean }) {
  return (
    <details className="source-row" open={shown}>
      <summary>
        <b>
          {r.dataSourceName} ({r.dataSourceId})
        </b>{" "}
        {shown && <span className="chip chip-succeeded">Shown</span>}{" "}
        <span className="muted small">
          updated {when(r.lastUpdated)}
          {r.slug ? ` · slug ${r.slug}` : ""}
          {r.oldSlug ? ` · old slug ${r.oldSlug}` : ""}
        </span>
      </summary>
      <p>
        <b>{r.title ?? <span className="muted">No title</span>}</b>
      </p>
      <p className="pre-wrap small">{r.description ?? "No description."}</p>
    </details>
  );
}
