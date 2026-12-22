import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { when } from "@/lib/format";
import { MARKDOWN_HELP, siteAreaOptions, type Faq, type Guide, type GuideCategory } from "@/lib/content";
import { copyGuide, deleteGuide, saveGuide } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";
import { FaqEditor, NewFaq } from "../../faqs/FaqEditor";

export const metadata: Metadata = { title: "Edit guide" };

type Props = { params: Promise<{ id: string }> };

export default async function EditGuidePage({ params }: Props) {
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  const { site, sites } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;

  let guide: Guide | null = null;
  let faqs: Faq[] = [];
  if (!isNew) {
    try {
      ({ guide, faqs } = await api<{ guide: Guide; faqs: Faq[] }>(`/api/admin/content/guides/${id}`));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
  }
  const siteId = guide?.siteId ?? site.siteId;
  const stayAreas = await siteAreaOptions(siteId);
  const categories = await api<GuideCategory[]>(`/api/admin/content/guide-categories?siteId=${siteId}`);
  const g = guide;
  const otherSite = g && g.siteId !== site.siteId ? sites.find((s) => s.siteId === g.siteId) : undefined;
  const date = (s: string | null | undefined) => (s ? s.slice(0, 10) : "");

  return (
    <>
      <p className="small">
        <Link href="/guides">‹ Guides</Link>
      </p>
      <header className="page-head">
        <div>
          <h1>
            {g?.emoji} {g?.title ?? "New guide"}
          </h1>
          <p className="muted">
            {g ? (
              <>
                /guides/{g.slug} · updated {when(g.updatedAt)}
                {g.updatedBy ? ` by ${g.updatedBy}` : ""}
                {site.isActive && g.isActive && (
                  <>
                    {" · "}
                    <a href={`https://${site.domain}/guides/${g.slug}`} target="_blank" rel="noreferrer">
                      View on {site.domain} ↗
                    </a>
                  </>
                )}
              </>
            ) : (
              `A new guide for ${site.siteName}.`
            )}
          </p>
          {otherSite && <p className="warn small">This guide belongs to {otherSite.siteName}, not the site chosen in the sidebar.</p>}
        </div>
        <SiteTag site={sites.find((s) => s.siteId === siteId) ?? site} />
      </header>

      <ActionForm action={saveGuide}>
        <input type="hidden" name="siteId" value={siteId} />
        {g && <input type="hidden" name="guideId" value={g.guideId} />}

        <section className="panel">
          <h2>Page</h2>
          <div className="form-grid">
            <label className="field">
              Title <small className="muted">the page heading</small>
              <input name="title" defaultValue={g?.title} maxLength={200} required />
            </label>
            <label className="field">
              Web address
              <small className="muted">/guides/… lower-case words and hyphens</small>
              <input name="slug" defaultValue={g?.slug} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" required />
            </label>
            <label className="field">
              Emoji
              <input name="emoji" defaultValue={g?.emoji ?? ""} maxLength={16} className="input-num" />
            </label>
            <label className="field">
              Category
              <select name="categoryId" defaultValue={g?.categoryId ?? ""}>
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Sort order <small className="muted">within its category</small>
              <input name="sortOrder" type="number" defaultValue={g?.sortOrder ?? 1000} className="input-num" />
            </label>
            <label className="field">
              Top bar position <small className="muted">empty = not in the guides top bar</small>
              <input name="navOrder" type="number" defaultValue={g?.navOrder ?? ""} className="input-num" />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="isActive" defaultChecked={g?.isActive ?? false} /> Live on the site
          </label>
          <label className="field">
            Intro <small className="muted">the paragraph under the heading</small>
            <textarea name="intro" rows={3} defaultValue={g?.intro ?? ""} maxLength={2000} />
          </label>
          <label className="field">
            Card text <small className="muted">shown on /guides and in guide lists</small>
            <textarea name="blurb" rows={3} defaultValue={g?.blurb ?? ""} maxLength={1000} />
          </label>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Body</h2>
            <span className="muted small">Markdown. Section headings with an id appear in the jump bar.</span>
          </div>
          <textarea name="body" rows={32} defaultValue={g?.body ?? ""} className="mono" style={{ width: "100%" }} />
          <details className="source-row">
            <summary>Formatting help</summary>
            <pre className="pre small">{MARKDOWN_HELP}</pre>
          </details>
        </section>

        <section className="panel">
          <h2>Search engines &amp; sharing</h2>
          <div className="form-grid form-grid-wide">
            <label className="field">
              Browser / Google title <small className="muted">up to ~60 characters; empty = title + site name</small>
              <input name="metaTitle" defaultValue={g?.metaTitle ?? ""} maxLength={200} />
            </label>
            <label className="field">
              Social / article headline
              <input name="socialTitle" defaultValue={g?.socialTitle ?? ""} maxLength={200} />
            </label>
          </div>
          <label className="field">
            Meta description <small className="muted">~150–160 characters</small>
            <textarea name="metaDescription" rows={2} defaultValue={g?.metaDescription ?? ""} maxLength={400} />
          </label>
          <label className="field">
            Keywords
            <input name="keywords" defaultValue={g?.keywords ?? ""} maxLength={500} />
          </label>
          <div className="form-grid">
            <label className="field">
              First published
              <input name="publishedOn" type="date" defaultValue={date(g?.publishedOn)} />
            </label>
            <label className="field">
              Content updated <small className="muted">set automatically when the text changes</small>
              <input name="contentUpdatedOn" type="date" defaultValue={date(g?.contentUpdatedOn)} />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>Places to stay &amp; experiences</h2>
          <div className="form-grid">
            <label className="field">
              Stays area
              <select name="staysArea" defaultValue={g?.staysArea ?? ""}>
                {[{ value: "", label: "Whole site (best rated)" }, ...stayAreas].map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Closest to (name) <small className="muted">optional: shows distances</small>
              <input name="venueName" defaultValue={g?.venueName ?? ""} maxLength={120} placeholder="e.g. Noosa National Park" />
            </label>
            <label className="field">
              Latitude
              <input name="venueLat" type="number" step="0.000001" defaultValue={g?.venueLat ?? ""} />
            </label>
            <label className="field">
              Longitude
              <input name="venueLon" type="number" step="0.000001" defaultValue={g?.venueLon ?? ""} />
            </label>
          </div>
          <div className="form-grid">
            <label className="field">
              Experiences search <small className="muted">empty = random top picks</small>
              <input name="experienceQuery" defaultValue={g?.experienceQuery ?? ""} maxLength={100} placeholder="e.g. whale" />
            </label>
            <label className="field">
              Experiences heading
              <input name="experienceTitle" defaultValue={g?.experienceTitle ?? ""} maxLength={120} placeholder="Things to Do" />
            </label>
            <label className="field">
              Emoji
              <input name="experienceEmoji" defaultValue={g?.experienceEmoji ?? ""} maxLength={16} className="input-num" />
            </label>
          </div>
          <label className="field">
            Experiences intro
            <textarea name="experienceIntro" rows={2} defaultValue={g?.experienceIntro ?? ""} maxLength={400} />
          </label>
        </section>

        <div className="form-actions">
          <Submit pending="Saving…">{g ? "Save guide" : "Create guide"}</Submit>
        </div>
      </ActionForm>

      {g && (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>Questions on this guide ({faqs.length})</h2>
              <span className="muted small">Shown under the guide and given to Google as FAQ markup</span>
            </div>
            {faqs.map((f) => (
              <FaqEditor key={f.faqId} faq={f} />
            ))}
            <NewFaq siteId={g.siteId} pageKey={`guide:${g.slug}`} />
          </section>

          <section className="panel narrow">
            <h2>Copy to another site</h2>
            <p className="muted small">Makes a switched-off copy (with its questions) on the other site, to rewrite for that audience.</p>
            <ActionForm action={copyGuide} className="form-inline">
              <input type="hidden" name="guideId" value={g.guideId} />
              <select name="toSiteId" defaultValue="" required>
                <option value="" disabled>
                  Choose a site
                </option>
                {sites
                  .filter((s) => s.siteId !== g.siteId)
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

          <ActionForm action={deleteGuide} inline confirm={`Delete "${g.title}" and its questions? This can't be undone.`} className="form-actions">
            <input type="hidden" name="guideId" value={g.guideId} />
            <Submit pending="Deleting…" variant="danger">
              Delete guide
            </Submit>
          </ActionForm>
        </>
      )}
    </>
  );
}
