import type { Metadata } from "next";
import Link from "next/link";
import { api, type Cycle, type JobsResponse, type JobState, type Paged } from "@/lib/api";
import { ago, bytes, interval, took, when } from "@/lib/format";
import { runJobs, sendTestEmail } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";
import { AutoRefresh } from "@/components/AutoRefresh";
import { StatusChip } from "@/components/Status";
import { CycleList } from "@/components/CycleList";

export const metadata: Metadata = { title: "Feeds & jobs" };

export default async function Dashboard() {
  const [{ status, agodaFeed }, recent] = await Promise.all([
    api<JobsResponse>("/api/admin/jobs"),
    api<Paged<Cycle>>("/api/admin/jobs/cycles?pageSize=5"),
  ]);
  const running = status.running || agodaFeed.running;
  const failing = status.jobs.filter((j) => j.lastRun?.status === "Failed").length;
  const warning = status.jobs.filter((j) => j.lastRun?.status === "Warning").length;

  return (
    <>
      <AutoRefresh active={running} />
      <header className="page-head">
        <div>
          <h1>Feeds &amp; jobs</h1>
          <p className="muted">
            The nightly cycle runs whichever jobs are due and emails a summary. Next scheduled run: <b>{when(status.nextScheduledAt)}</b>{" "}
            ({ago(status.nextScheduledAt)}).
          </p>
        </div>
      </header>

      {status.running && status.current ? (
        <section className="banner banner-running" aria-live="polite">
          <span className="pulse" aria-hidden="true" />
          <div>
            <b>Cycle {status.current.cycleId} is running</b> ({status.current.trigger})
            {status.current.job ? (
              <>
                {" "}— now on <b>{status.current.job}</b>, started {ago(status.current.jobStartedAt)}
              </>
            ) : null}
            <div className="muted small">This page refreshes every few seconds until it finishes.</div>
          </div>
        </section>
      ) : failing + warning > 0 ? (
        <section className={`banner ${failing ? "banner-failed" : "banner-warning"}`}>
          {failing > 0 && <b>{failing} job{failing > 1 ? "s" : ""} failed last time. </b>}
          {warning > 0 && <span>{warning} finished with warnings. </span>}
          <span className="muted">See the details below or in Run history.</span>
        </section>
      ) : (
        <section className="banner banner-ok">✓ Every job succeeded on its last run.</section>
      )}

      <section className="panel">
        <div className="panel-head">
          <h2>Bulk refresh</h2>
        </div>
        <div className="bulk">
          <ActionForm action={runJobs} inline>
            <input type="hidden" name="force" value="false" />
            <Submit variant="secondary" pending="Starting…" title="Runs only the jobs whose interval has passed">
              Run due jobs now
            </Submit>
          </ActionForm>
          <ActionForm
            action={runJobs}
            inline
            confirm="Run every job now, even ones that aren't due? The Agoda download alone takes about 20 minutes."
          >
            <input type="hidden" name="force" value="true" />
            <Submit pending="Starting…">Refresh everything now</Submit>
          </ActionForm>
          <ActionForm action={sendTestEmail} inline>
            <Submit variant="ghost" pending="Sending…">
              Send test email
            </Submit>
          </ActionForm>
        </div>
        {running && <p className="muted small">A cycle is running — new runs can start once it finishes.</p>}
      </section>

      <section className="jobs-grid">
        {status.jobs.map((job) => (
          <JobCard key={job.key} job={job} running={status.current?.job === job.name} busy={status.running} />
        ))}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Agoda feed download</h2>
          {agodaFeed.running && <StatusChip status="Running" />}
        </div>
        {agodaFeed.latest ? (
          <dl className="facts">
            <div>
              <dt>Last download</dt>
              <dd>
                {when(agodaFeed.latest.completedAt)} <span className="muted">({ago(agodaFeed.latest.completedAt)})</span>
              </dd>
            </div>
            <div>
              <dt>Took</dt>
              <dd>{took(agodaFeed.latest.startedAt, agodaFeed.latest.completedAt)}</dd>
            </div>
            <div>
              <dt>Zip</dt>
              <dd>{bytes(agodaFeed.latest.zipBytes)}</dd>
            </div>
            <div>
              <dt>CSV</dt>
              <dd>{agodaFeed.latest.files.map((f) => bytes(f.bytes)).join(", ")}</dd>
            </div>
            <div className="wide">
              <dt>Folder</dt>
              <dd className="mono">{agodaFeed.latest.folder}</dd>
            </div>
          </dl>
        ) : (
          <p className="muted">No completed download yet.</p>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Recent cycles</h2>
          <Link href="/jobs" className="link">
            Full history →
          </Link>
        </div>
        <CycleList cycles={recent.items} />
      </section>
    </>
  );
}

function JobCard({ job, running, busy }: { job: JobState; running: boolean; busy: boolean }) {
  const last = job.lastRun;
  return (
    <article className={`job ${!job.enabled ? "is-disabled" : ""}`}>
      <div className="job-head">
        <h3>{job.name}</h3>
        {running ? <StatusChip status="Running" /> : last ? <StatusChip status={last.status} /> : <StatusChip status="Never run" />}
      </div>
      <p className="job-summary">{last?.summary ?? "No runs recorded yet."}</p>
      <dl className="facts facts-tight">
        <div>
          <dt>Schedule</dt>
          <dd>{job.enabled ? interval(job.intervalHours) : "Disabled"}</dd>
        </div>
        <div>
          <dt>Last run</dt>
          <dd title={when(last?.startedAt)}>{ago(last?.startedAt)}</dd>
        </div>
        <div>
          <dt>Last success</dt>
          <dd title={when(job.lastSuccessAt)}>{ago(job.lastSuccessAt)}</dd>
        </div>
        <div>
          <dt>Next due</dt>
          <dd title={when(job.nextDueAt)}>{job.nextDueAt ? ago(job.nextDueAt) : "Now"}</dd>
        </div>
      </dl>
      <div className="job-actions">
        <ActionForm action={runJobs} confirm={`Run ${job.name} now?`}>
          <input type="hidden" name="jobs" value={job.key} />
          <input type="hidden" name="force" value="true" />
          <Submit variant="secondary" pending="Starting…">
            {busy ? "Busy…" : "Run now"}
          </Submit>
        </ActionForm>
        <Link href={`/jobs?job=${encodeURIComponent(job.name)}`} className="link small">
          History
        </Link>
      </div>
    </article>
  );
}
