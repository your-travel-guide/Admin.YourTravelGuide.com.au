import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { when } from "@/lib/format";
import { SiteTag } from "@/components/SiteTag";
import type { SiteConfig } from "@/lib/content";

export const metadata: Metadata = { title: "Destinations" };

/** The chosen site's destination pages: one per area, in the areas' order. */
export default async function DestinationsPage() {
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const { areas, destinations } = await api<SiteConfig>(`/api/admin/sites/${site.siteId}/config`);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Destinations</h1>
          <p className="muted">
            The pages under {site.domain}/destinations, one per area. Their names, emoji, colours and order come from{" "}
            <Link href="/site-settings">Site settings</Link>; add an area there to get a new destination here.
          </p>
        </div>
        <SiteTag site={site} />
      </header>
      <section className="panel">
        {areas.length === 0 && <p className="muted">This site has no areas yet.</p>}
        <table className="table">
          <tbody>
            {areas.map((a) => {
              const d = destinations.find((x) => x.slug === a.slug);
              return (
                <tr key={a.slug}>
                  <td style={{ width: 32 }}>{a.emoji}</td>
                  <td>
                    <Link href={`/destinations/${a.slug}`} className="link"><b>{a.name}</b></Link>
                    <div className="muted small">/destinations/{a.slug}</div>
                  </td>
                  <td className="small nowrap">
                    {!d ? <span className="chip chip-skipped">No page yet</span> : !d.isActive && <span className="chip chip-skipped">Off</span>}
                  </td>
                  <td className="small nowrap">{d && !d.cardImage && <span className="muted">No photo</span>}</td>
                  <td className="muted small nowrap">{d && <>Updated {when(d.updatedAt)}{d.updatedBy ? ` by ${d.updatedBy}` : ""}</>}</td>
                  <td className="small nowrap">
                    {site.isActive && d?.isActive && (
                      <a href={`https://${site.domain}/destinations/${a.slug}`} target="_blank" rel="noreferrer">View ↗</a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
