import type { Metadata } from "next";
import Link from "next/link";
import { api, type ExperienceMeta, type TagType } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import { createTagType, deleteTagType, updateTagType } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Experience tags" };

const EFFECTS = [
  { value: "none", label: "None (for matching pages only)" },
  { value: "promote", label: "Promote: shown first" },
  { value: "exclude", label: "Exclude: hidden from general lists" },
  { value: "hide", label: "Hide: not on the site at all" },
] as const;

export default async function TagTypesPage() {
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const { tagTypes } = await api<ExperienceMeta>(`/api/admin/experiences/meta?siteId=${site.siteId}`);

  return (
    <>
      <p className="small">
        <Link href="/viator">‹ Viator experiences</Link>
      </p>
      <header className="page-head">
        <div>
          <h1>Experience tags</h1>
          <p className="muted">
            Internal labels for matching experiences to pages. The list is shared by every site; tagging is per site (counts are for{" "}
            {site.domain}). The site asks for experiences by tag code, e.g. <code>tags=couples</code>.
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      <section className="panel">
        <div className="panel-head">
          <h2>{tagTypes.length} tags</h2>
          <span className="muted small">Lowest sort order first</span>
        </div>
        {tagTypes.map((t) => (
          <TagRow key={t.tagTypeId} tag={t} />
        ))}
      </section>

      <section className="panel narrow">
        <h2>Add a tag</h2>
        <ActionForm action={createTagType} resetOnSuccess>
          <Fields />
          <label className="field">
            Code
            <small className="muted">What the site uses to ask for it. Leave empty to make it from the name. Can&apos;t be changed later.</small>
            <input name="code" maxLength={50} placeholder="e.g. rainy-day" />
          </label>
          <div className="form-actions">
            <Submit pending="Adding…">Add tag</Submit>
          </div>
        </ActionForm>
      </section>
    </>
  );
}

function TagRow({ tag: t }: { tag: TagType }) {
  return (
    <details className="source-row">
      <summary>
        <span className="tag-chip" style={{ background: t.color ?? "#475569" }}>
          {t.name}
        </span>{" "}
        <code className="small">{t.code}</code>{" "}
        {t.effect !== "none" && <span className="chip chip-running">{t.effect === "promote" ? "Shown first" : t.effect === "hide" ? "Not on the site" : "Hidden from general lists"}</span>}{" "}
        {!t.isActive && <span className="chip chip-skipped">Inactive</span>}{" "}
        <span className="muted small">
          {t.usedCount} {t.usedCount === 1 ? "experience" : "experiences"}
          {t.description ? ` · ${t.description}` : ""}
        </span>
      </summary>
      <ActionForm action={updateTagType}>
        <input type="hidden" name="tagTypeId" value={t.tagTypeId} />
        <Fields tag={t} />
        <input type="hidden" name="isActiveField" value="1" />
        <label className="check">
          <input type="checkbox" name="isActive" defaultChecked={t.isActive} /> Active (inactive tags stay on experiences but are ignored)
        </label>
        <div className="form-actions">
          <Submit pending="Saving…">Save</Submit>
        </div>
      </ActionForm>
      <ActionForm
        action={deleteTagType}
        inline
        className="form-actions"
        confirm={`Delete "${t.name}"? It's removed from every experience on every site.`}
      >
        <input type="hidden" name="tagTypeId" value={t.tagTypeId} />
        <Submit pending="Deleting…" variant="danger">
          Delete tag
        </Submit>
      </ActionForm>
    </details>
  );
}

function Fields({ tag }: { tag?: TagType }) {
  return (
    <div className="form-grid">
      <label className="field">
        Name
        <input name="name" defaultValue={tag?.name} maxLength={100} required />
      </label>
      <label className="field">
        Colour
        <input name="color" type="color" defaultValue={tag?.color ?? "#475569"} />
      </label>
      <label className="field">
        Effect on the site
        <select name="effect" defaultValue={tag?.effect ?? "none"}>
          {EFFECTS.map((e) => (
            <option key={e.value} value={e.value}>
              {e.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Sort order
        <input name="sortOrder" type="number" min={0} max={10000} defaultValue={tag?.sortOrder} />
      </label>
      <label className="field form-grid-wide">
        Description
        <input name="description" defaultValue={tag?.description ?? ""} maxLength={300} placeholder="When to use it" />
      </label>
    </div>
  );
}
