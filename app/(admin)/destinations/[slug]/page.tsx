import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { when } from "@/lib/format";
import { SiteTag } from "@/components/SiteTag";
import type { DestinationField, SiteConfig } from "@/lib/content";
import { deleteDestination, saveDestination } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Edit destination" };

/** rows: a text box that many lines high; without it, a single line. max = the column's size (sql/039). */
type Field = { name: DestinationField; label: string; help?: string; rows?: number; max?: number };

const SECTIONS: { title: string; note?: string; fields: Field[] }[] = [
  {
    title: "The page",
    fields: [
      { name: "intro", label: "Intro under the page title", rows: 3 },
      { name: "highlights", label: "Highlights", help: "Comma-separated; shown as tags.", max: 500 },
      { name: "heading", label: "Heading above the main text", max: 200 },
      { name: "subHeading", label: "Line under that heading", max: 300 },
      { name: "body", label: "Main text", help: "Leave a blank line between paragraphs. Changing it updates the “Updated” date.", rows: 14 },
      { name: "images", label: "Photos", help: "One per line: address on the site | description. For example: /noosa-main-hero.jpg | Noosa Main Beach", rows: 4 },
      { name: "tips", label: "Tips", help: "One per line: emoji | title | text", rows: 6 },
      { name: "suitedFor", label: "Best suited to", help: "One per line: emoji | title | text", rows: 5 },
      { name: "areasCovered", label: "Areas covered", help: "Comma-separated.", max: 1000 },
      { name: "guides", label: "Guides", help: "One per line: emoji | guide slug | title | text. Guides this site doesn't have are left out.", rows: 5 },
      { name: "ratings", label: "Travel style ratings", help: "One per line: emoji | travel style | score from 0 to 3. Used in the comparison on the destinations page.", rows: 6 },
    ],
  },
  {
    title: "On the home and destinations pages",
    fields: [
      { name: "cardText", label: "Card text", rows: 2, max: 400 },
      { name: "cardImage", label: "Card photo", help: "An address on the site, like /noosa-card.jpg. Without one, the card shows the area's colour and emoji.", max: 300 },
      { name: "cardImageAlt", label: "Card photo description", max: 300 },
      { name: "hubTagline", label: "Destinations page: tagline", max: 200 },
      { name: "hubText", label: "Destinations page: text", help: "Leave a blank line between paragraphs.", rows: 7 },
      { name: "hubSuburbs", label: "Destinations page: suburbs", help: "Comma-separated.", max: 500 },
    ],
  },
  {
    title: "Header menu and links",
    fields: [
      { name: "menuText", label: "Menu text", rows: 2, max: 400 },
      { name: "menuLinks", label: "Menu buttons", help: "One per line: label | link, starting with /", rows: 3, max: 1000 },
      { name: "linkTitle", label: "Link title", help: "What a link to this page says when hovered over.", max: 200 },
      { name: "crumbName", label: "Name in the breadcrumb", help: "Blank uses the area's name.", max: 100 },
    ],
  },
  {
    title: "Accommodation and experiences",
    fields: [
      { name: "stayText", label: "Where to stay", help: "Shown on the accommodation page. Leave a blank line between paragraphs.", rows: 7 },
      { name: "stayMetaTitle", label: "Accommodation: Google title", help: "Blank keeps this area's accommodation page out of Google.", max: 200 },
      { name: "stayMetaDescription", label: "Accommodation: Google description", rows: 2, max: 400 },
      { name: "searchTerm", label: "Experience search words", help: "Finds tours that have no location set, by the words in their text. Blank uses the area's name.", max: 100 },
    ],
  },
  {
    title: "Google and sharing",
    fields: [
      { name: "metaTitle", label: "Google title", max: 200 },
      { name: "metaDescription", label: "Google description", help: "About 150 characters.", rows: 2, max: 400 },
      { name: "keywords", label: "Keywords", help: "Comma-separated.", rows: 2, max: 1000 },
      { name: "ogImage", label: "Sharing photo", help: "An address on the site. Blank makes one from the page title.", max: 300 },
    ],
  },
];

export default async function EditDestinationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const { areas, destinations } = await api<SiteConfig>(`/api/admin/sites/${site.siteId}/config`);
  const area = areas.find((a) => a.slug === slug);
  if (!area) notFound(); // also when the site was switched while a destination was open
  const d = destinations.find((x) => x.slug === slug);

  return (
    <>
      <p className="small"><Link href="/destinations">‹ Destinations</Link></p>
      <header className="page-head">
        <div>
          <h1>{area.emoji} {area.name}</h1>
          <p className="muted">
            /destinations/{slug}
            {d ? ` · updated ${when(d.updatedAt)}${d.updatedBy ? ` by ${d.updatedBy}` : ""}` : " · no page yet"}
            {site.isActive && d?.isActive && (
              <>{" · "}<a href={`https://${site.domain}/destinations/${slug}`} target="_blank" rel="noreferrer">View on {site.domain} ↗</a></>
            )}
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      {/* key: switching site or destination starts a fresh form */}
      <ActionForm action={saveDestination} key={`${site.siteId}-${slug}`}>
        <input type="hidden" name="siteId" value={site.siteId} />
        <input type="hidden" name="slug" value={slug} />
        <section className="panel">
          <label className="check">
            <input type="checkbox" name="isActive" defaultChecked={d?.isActive ?? true} /> Show this destination on the site
          </label>
          <div className="form-grid">
            <label className="field">
              <span>&ldquo;Updated&rdquo; date</span>
              <input name="contentUpdatedOn" type="date" defaultValue={d?.contentUpdatedOn?.slice(0, 10) ?? ""} />
            </label>
            <label className="field">
              <span>Latitude (for Google)</span>
              <input name="latitude" type="number" step="0.00001" defaultValue={d?.latitude ?? ""} />
            </label>
            <label className="field">
              <span>Longitude</span>
              <input name="longitude" type="number" step="0.00001" defaultValue={d?.longitude ?? ""} />
            </label>
          </div>
        </section>
        {SECTIONS.map((s) => (
          <section className="panel" key={s.title}>
            <h2>{s.title}</h2>
            {s.fields.map((f) => (
              <label className="field" key={f.name}>
                <span>{f.label}</span>
                {f.rows
                  ? <textarea name={f.name} rows={f.rows} maxLength={f.max} defaultValue={d?.[f.name] ?? ""} />
                  : <input name={f.name} maxLength={f.max} defaultValue={d?.[f.name] ?? ""} />}
                {f.help && <small className="muted">{f.help}</small>}
              </label>
            ))}
          </section>
        ))}
        <Submit pending="Saving…">{d ? "Save" : "Add page"}</Submit>
      </ActionForm>

      {d && (
        <section className="panel" style={{ marginTop: 18 }}>
          <h2>Delete</h2>
          <p className="small muted">Deletes the page and all its text. To hide it for now, untick &ldquo;Show this destination&rdquo; instead.</p>
          <ActionForm action={deleteDestination} confirm={`Delete the ${area.name} page and its text?`} inline>
            <input type="hidden" name="siteId" value={site.siteId} />
            <input type="hidden" name="slug" value={slug} />
            <Submit variant="danger" pending="Deleting…">Delete page</Submit>
          </ActionForm>
        </section>
      )}
    </>
  );
}
