import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { when } from "@/lib/format";
import type { Guide, GuideCategory } from "@/lib/content";
import { deleteGuideCategory, saveGuideCategory } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Guides" };

export default async function GuidesPage() {
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const [guides, categories] = await Promise.all([
    api<Guide[]>(`/api/admin/content/guides?siteId=${site.siteId}`),
    api<GuideCategory[]>(`/api/admin/content/guide-categories?siteId=${site.siteId}`),
  ]);
  const groups = [
    ...categories.map((c) => ({ c, list: guides.filter((g) => g.categoryId === c.categoryId) })),
    { c: null, list: guides.filter((g) => !categories.some((c) => c.categoryId === g.categoryId)) },
  ].filter((g) => g.c || g.list.length);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Guides</h1>
          <p className="muted">
            The guide pages on {site.domain}/guides. Each site has its own guides; use <b>Copy to another site</b> on a guide to start a
            version for a new site.
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <p>
        <Link href="/guides/new" className="btn btn-primary">
          + New guide
        </Link>
      </p>

      {groups.map(({ c, list }) => (
        <section className="panel" key={c?.categoryId ?? "none"}>
          <div className="panel-head">
            <h2>
              {c ? <span style={{ color: c.accent }}>{c.name}</span> : "No category"} <span className="muted small">({list.length})</span>
            </h2>
            {c && <span className="muted small">{c.label}</span>}
          </div>
          {list.length === 0 && <p className="muted small">No guides in this category yet.</p>}
          <table className="table">
            <tbody>
              {list.map((g) => (
                <tr key={g.guideId}>
                  <td style={{ width: 32 }}>{g.emoji}</td>
                  <td>
                    <Link href={`/guides/${g.guideId}`} className="link">
                      <b>{g.title}</b>
                    </Link>
                    <div className="muted small">/guides/{g.slug}</div>
                  </td>
                  <td className="small nowrap">
                    {!g.isActive && <span className="chip chip-skipped">Off</span>} {g.navOrder != null && <span className="chip chip-running">Top bar</span>}
                  </td>
                  <td className="muted small nowrap">
                    Updated {when(g.updatedAt)}
                    {g.updatedBy ? ` by ${g.updatedBy}` : ""}
                  </td>
                  <td className="small nowrap">
                    {site.isActive && g.isActive && (
                      <a href={`https://${site.domain}/guides/${g.slug}`} target="_blank" rel="noreferrer">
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

      <section className="panel">
        <div className="panel-head">
          <h2>Categories</h2>
          <span className="muted small">The groups on /guides, lowest sort order first</span>
        </div>
        {categories.map((c) => (
          <details className="source-row" key={c.categoryId}>
            <summary>
              <span className="tag-chip" style={{ background: c.accent }}>
                {c.name}
              </span>{" "}
              <span className="muted small">
                {c.label} · order {c.sortOrder}
              </span>
            </summary>
            <ActionForm action={saveGuideCategory}>
              <input type="hidden" name="categoryId" value={c.categoryId} />
              <input type="hidden" name="siteId" value={site.siteId} />
              <CategoryFields c={c} />
              <div className="form-actions">
                <Submit pending="Saving…">Save category</Submit>
              </div>
            </ActionForm>
            <ActionForm action={deleteGuideCategory} inline confirm={`Delete "${c.name}"? Its guides stay, without a category.`} className="form-actions">
              <input type="hidden" name="categoryId" value={c.categoryId} />
              <Submit pending="Deleting…" variant="danger">
                Delete category
              </Submit>
            </ActionForm>
          </details>
        ))}
        <details className="source-row">
          <summary>
            <b>+ Add a category</b>
          </summary>
          <ActionForm action={saveGuideCategory} resetOnSuccess>
            <input type="hidden" name="siteId" value={site.siteId} />
            <CategoryFields />
            <div className="form-actions">
              <Submit pending="Adding…">Add category</Submit>
            </div>
          </ActionForm>
        </details>
      </section>
    </>
  );
}

function CategoryFields({ c }: { c?: GuideCategory }) {
  return (
    <div className="form-grid">
      <label className="field">
        Name
        <input name="name" defaultValue={c?.name} maxLength={100} required />
      </label>
      <label className="field">
        Label <small className="muted">small heading above it</small>
        <input name="label" defaultValue={c?.label} maxLength={100} />
      </label>
      <label className="field">
        Sort order
        <input name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 100} className="input-num" />
      </label>
      {(["accent", "hoverAccent", "bg", "border"] as const).map((k) => (
        <label className="field" key={k}>
          {{ accent: "Colour", hoverAccent: "Hover colour", bg: "Background", border: "Border" }[k]}
          <input name={k} type="color" defaultValue={c?.[k] ?? { accent: "#f4830f", hoverAccent: "#d9720a", bg: "#fff5eb", border: "#fdd9b4" }[k]} />
        </label>
      ))}
    </div>
  );
}
