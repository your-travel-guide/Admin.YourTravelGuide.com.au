import type { Metadata } from "next";
import Link from "next/link";
import { api, type Cycle, type JobsResponse, type Paged } from "@/lib/api";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CycleList } from "@/components/CycleList";

export const metadata: Metadata = { title: "Run history" };

const STATUSES = ["Failed", "Warning", "Succeeded", "Skipped"];
const PAGE_SIZE = 20;

type Search = { job?: string; status?: string; page?: string };

export default async function JobHistory({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (sp.job) q.set("job", sp.job);
  if (sp.status) q.set("status", sp.status);

  const [cycles, jobs] = await Promise.all([
    api<Paged<Cycle>>(`/api/admin/jobs/cycles?${q}`),
    api<JobsResponse>("/api/admin/jobs"),
  ]);
  const pages = Math.max(1, Math.ceil(cycles.total / PAGE_SIZE));
  const link = (changes: Partial<Search>) => {
    const next = new URLSearchParams();
    const merged = { ...sp, ...changes };
    if (merged.job) next.set("job", merged.job);
    if (merged.status) next.set("status", merged.status);
    if (merged.page && merged.page !== "1") next.set("page", merged.page);
    const s = next.toString();
    return s ? `/jobs?${s}` : "/jobs";
  };

  return (
    <>
      <AutoRefresh active={jobs.status.running} />
      <header className="page-head">
        <div>
          <h1>Run history</h1>
          <p className="muted">
            Every cycle, newest first. Open one to see each job&apos;s summary and details. {cycles.total} cycle
            {cycles.total === 1 ? "" : "s"}
            {sp.job || sp.status ? " match" : " in total"}.
          </p>
        </div>
      </header>

      <section className="filters">
        <div className="filter-group">
          <span className="filter-label">Job</span>
          <Link href={link({ job: undefined, page: undefined })} className={`pill ${!sp.job ? "is-active" : ""}`}>
            All
          </Link>
          {jobs.status.jobs.map((j) => (
            <Link key={j.key} href={link({ job: j.name, page: undefined })} className={`pill ${sp.job === j.name ? "is-active" : ""}`}>
              {j.name}
            </Link>
          ))}
        </div>
        <div className="filter-group">
          <span className="filter-label">Status</span>
          <Link href={link({ status: undefined, page: undefined })} className={`pill ${!sp.status ? "is-active" : ""}`}>
            Any
          </Link>
          {STATUSES.map((s) => (
            <Link key={s} href={link({ status: s, page: undefined })} className={`pill pill-${s.toLowerCase()} ${sp.status === s ? "is-active" : ""}`}>
              {s}
            </Link>
          ))}
        </div>
      </section>

      <section className="panel">
        <CycleList cycles={cycles.items} />
        {pages > 1 && (
          <nav className="pager" aria-label="Pages">
            {page > 1 ? <Link href={link({ page: String(page - 1) })}>← Newer</Link> : <span />}
            <span className="muted small">
              Page {page} of {pages}
            </span>
            {page < pages ? <Link href={link({ page: String(page + 1) })}>Older →</Link> : <span />}
          </nav>
        )}
      </section>
    </>
  );
}
