import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiError, type WorkItem } from "@/lib/api";
import { getSites, siteName } from "@/lib/site";
import { when } from "@/lib/format";
import { AREAS, areaLabel, KINDS, PRIORITIES, STATUSES } from "@/lib/workItems";
import { deleteWorkItem, updateWorkItem } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Work item" };

export default async function WorkItemPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  let item: WorkItem;
  try {
    item = await api<WorkItem>(`/api/admin/work-items/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const sites = await getSites();
  const closed = item.status === "done" || item.status === "dismissed";
  const data = prettyJson(item.data);
  const external = item.link && /^https?:\/\//i.test(item.link);

  return (
    <>
      <p className="small">
        <Link href="/work-items">‹ Work items</Link>
      </p>
      <header className="page-head">
        <div>
          <h1>
            <span className="muted">#{item.id}</span> {item.title}
          </h1>
          <p className="wi-meta small">
            <span className={`chip ${KINDS[item.kind].chip}`}>
              {KINDS[item.kind].icon} {KINDS[item.kind].label}
            </span>
            <span className={`chip ${STATUSES[item.status].chip}`}>{STATUSES[item.status].label}</span>
            <span className="muted">
              {item.source === "manual" ? `Added by ${item.createdBy}` : `Flagged by ${item.source}`} {when(item.createdAt)}
              {item.timesFlagged > 1 ? `, flagged ${item.timesFlagged} times` : ""}
              {item.updatedBy ? ` · last change by ${item.updatedBy} ${when(item.updatedAt)}` : ""}
              {closed && item.resolvedAt ? ` · closed by ${item.resolvedBy ?? "?"} ${when(item.resolvedAt)}` : ""}
            </span>
          </p>
          {item.link && (
            <p className="small">
              {external ? (
                <a href={item.link} target="_blank" rel="noreferrer">
                  {item.link} ↗
                </a>
              ) : (
                <Link href={item.link}>{item.link}</Link>
              )}
            </p>
          )}
        </div>
      </header>

      {data && (
        <section className="panel">
          <div className="panel-head">
            <h2>What was flagged</h2>
            {item.sourceRef && <span className="muted small">{item.sourceRef}</span>}
          </div>
          <pre className="wi-data">{data}</pre>
        </section>
      )}

      <section className="panel">
        <ActionForm action={updateWorkItem} className="wi-form">
          <input type="hidden" name="id" value={item.id} />
          <label className="field wi-wide">
            Title
            <input name="title" required maxLength={200} defaultValue={item.title} />
          </label>
          <label className="field">
            Status
            <select name="status" defaultValue={item.status}>
              {Object.entries(STATUSES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Type
            <select name="kind" defaultValue={item.kind}>
              {Object.entries(KINDS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Priority
            <select name="priority" defaultValue={item.priority}>
              {Object.entries(PRIORITIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Site
            <select name="siteId" defaultValue={item.siteId ?? ""}>
              <option value="">All sites</option>
              {sites.map((s) => (
                <option key={s.siteId} value={s.siteId}>
                  {s.siteName}
                </option>
              ))}
              {item.siteId && !sites.some((s) => s.siteId === item.siteId) && (
                <option value={item.siteId}>{siteName(sites, item.siteId)}</option>
              )}
            </select>
          </label>
          <label className="field">
            Area
            <select name="area" defaultValue={item.area ?? ""}>
              <option value="">–</option>
              {[...new Set([...AREAS, ...(item.area ? [item.area] : [])])].map((a) => (
                <option key={a} value={a}>
                  {areaLabel(a)}
                </option>
              ))}
            </select>
          </label>
          <label className="field wi-wide">
            Details
            <textarea name="details" rows={8} maxLength={20000} defaultValue={item.details ?? ""} />
          </label>
          <label className="field wi-wide">
            Link
            <input name="link" maxLength={500} defaultValue={item.link ?? ""} />
          </label>
          <label className="field wi-wide">
            Closing note <small className="muted">What was done, or why it was dismissed</small>
            <textarea name="resolution" rows={2} maxLength={1000} defaultValue={item.resolution ?? ""} />
          </label>
          <div className="field field-end">
            <Submit pending="Saving…">Save</Submit>
          </div>
        </ActionForm>
      </section>

      <section className="panel">
        <ActionForm action={deleteWorkItem} inline confirm={`Delete #${item.id} for good? Dismissing keeps a record.`}>
          <input type="hidden" name="id" value={item.id} />
          <Submit variant="danger" pending="Deleting…">
            Delete
          </Submit>
          <span className="muted small">Prefer Dismiss for flagged items: a dismissed item isn&apos;t flagged again unless it changes.</span>
        </ActionForm>
      </section>
    </>
  );
}

function prettyJson(raw: string | null): string | null {
  if (!raw) return null;
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}
