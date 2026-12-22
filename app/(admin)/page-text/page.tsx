import type { Metadata } from "next";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { when } from "@/lib/format";
import { SiteTag } from "@/components/SiteTag";
import type { SiteText } from "@/lib/content";
import { saveSiteText } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Page text" };

/** Text box height: roughly what the wording needs, within reason. */
const rowsFor = (t: SiteText) => {
  const s = t.value ?? t.defaultValue ?? "";
  return Math.min(16, Math.max(2, s.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 110)), 0)));
};

/** The chosen site's wording for titles, intros and lists across its pages; blank uses the shared default. */
export default async function PageTextPage() {
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const texts = await api<SiteText[]>(`/api/admin/sites/${site.siteId}/text`);
  const groups = [...new Set(texts.map((t) => t.groupName))].map((name) => ({ name, list: texts.filter((t) => t.groupName === name) }));

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Page text</h1>
          <p className="muted">
            The wording on {site.domain}. Leave a box blank to use the shared default, shown in grey. These fill in by themselves:{" "}
            {"{region} {theRegion} {onRegion} {state} {brand} {domain} {areas} {firstArea} {lastArea}"}.
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      {groups.map((g) => (
        <details className="panel" key={`${site.siteId}-${g.name}`}>
          <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 17 }}>
            {g.name}{" "}
            <span className="muted small">({g.list.filter((t) => t.value !== null).length} of {g.list.length} worded for this site)</span>
          </summary>
          <ActionForm action={saveSiteText}>
            <input type="hidden" name="siteId" value={site.siteId} />
            {g.list.map((t) => (
              <div key={t.textKey} style={{ marginTop: 16 }}>
                <label className="field">
                  <span>{t.label}</span>
                  {t.kind === "line"
                    ? <input name={`text:${t.textKey}`} defaultValue={t.value ?? ""} placeholder={t.defaultValue ?? ""} />
                    : <textarea name={`text:${t.textKey}`} rows={rowsFor(t)} maxLength={20000} defaultValue={t.value ?? ""} placeholder={t.defaultValue ?? ""} />}
                  {t.help && <small className="muted">{t.help}</small>}
                </label>
                <div className="small muted" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                  {t.defaultValue && (
                    <label className="check small">
                      <input type="checkbox" name={`hide:${t.textKey}`} defaultChecked={t.value === ""} /> Show nothing here
                    </label>
                  )}
                  {t.updatedAt && <span>Updated {when(t.updatedAt)}{t.updatedBy ? ` by ${t.updatedBy}` : ""}</span>}
                </div>
              </div>
            ))}
            <Submit pending="Saving…">Save {g.name.toLowerCase()}</Submit>
          </ActionForm>
        </details>
      ))}
    </>
  );
}
