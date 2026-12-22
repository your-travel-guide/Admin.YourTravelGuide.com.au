import { when } from "@/lib/format";
import type { Faq } from "@/lib/content";
import { deleteFaq, saveFaq } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

/** One question, expandable to edit (used on the FAQs page and on each guide). */
export function FaqEditor({ faq: f, categories }: { faq: Faq; categories?: string[] }) {
  return (
    <details className="source-row">
      <summary>
        <b>{f.question}</b> {!f.isActive && <span className="chip chip-skipped">Hidden</span>}{" "}
        <span className="muted small">
          order {f.sortOrder} · updated {when(f.updatedAt)}
          {f.updatedBy ? ` by ${f.updatedBy}` : ""}
        </span>
      </summary>
      <ActionForm action={saveFaq}>
        <input type="hidden" name="faqId" value={f.faqId} />
        <input type="hidden" name="siteId" value={f.siteId} />
        <input type="hidden" name="pageKey" value={f.pageKey} />
        <input type="hidden" name="isActiveField" value="1" />
        <FaqFields f={f} categories={categories} />
        <label className="check">
          <input type="checkbox" name="isActive" defaultChecked={f.isActive} /> Shown on the site
        </label>
        <div className="form-actions">
          <Submit pending="Saving…">Save question</Submit>
        </div>
      </ActionForm>
      <ActionForm action={deleteFaq} inline confirm="Delete this question?" className="form-actions">
        <input type="hidden" name="faqId" value={f.faqId} />
        <Submit pending="Deleting…" variant="danger">
          Delete
        </Submit>
      </ActionForm>
    </details>
  );
}

export function NewFaq({ siteId, pageKey, categories }: { siteId: number; pageKey: string; categories?: string[] }) {
  return (
    <details className="source-row">
      <summary>
        <b>+ Add a question</b>
      </summary>
      <ActionForm action={saveFaq} resetOnSuccess>
        <input type="hidden" name="siteId" value={siteId} />
        <input type="hidden" name="pageKey" value={pageKey} />
        <FaqFields categories={categories} />
        <div className="form-actions">
          <Submit pending="Adding…">Add question</Submit>
        </div>
      </ActionForm>
    </details>
  );
}

function FaqFields({ f, categories }: { f?: Faq; categories?: string[] }) {
  return (
    <>
      <div className="form-grid form-grid-wide">
        <label className="field">
          Question
          <input name="question" defaultValue={f?.question} maxLength={400} required />
        </label>
        {categories && (
          <label className="field">
            Group
            <input name="category" defaultValue={f?.category ?? ""} maxLength={100} list="faq-categories" />
            <datalist id="faq-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
        )}
        <label className="field">
          Sort order
          <input name="sortOrder" type="number" defaultValue={f?.sortOrder ?? 1000} className="input-num" />
        </label>
      </div>
      <label className="field">
        Answer <small className="muted">Markdown: **bold**, [link](/guides/…), blank line between paragraphs</small>
        <textarea name="answer" rows={6} defaultValue={f?.answer} required />
      </label>
      <div className="form-grid">
        <label className="field">
          Button label <small className="muted">optional</small>
          <input name="ctaLabel" defaultValue={f?.ctaLabel ?? ""} maxLength={100} placeholder="Full seasons guide →" />
        </label>
        <label className="field">
          Button link
          <input name="ctaHref" defaultValue={f?.ctaHref ?? ""} maxLength={400} placeholder="/guides/best-time-to-visit" />
        </label>
      </div>
      <label className="field">
        Answer for Google <small className="muted">optional plain-text version for FAQ markup; empty = the answer without formatting</small>
        <textarea name="schemaText" rows={2} defaultValue={f?.schemaText ?? ""} />
      </label>
    </>
  );
}
