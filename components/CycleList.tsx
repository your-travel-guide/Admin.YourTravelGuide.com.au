import type { Cycle } from "@/lib/api";
import { took, when } from "@/lib/format";
import { Details, StatusChip } from "@/components/Status";

/** Cycles with their runs; each opens to show run summaries and details (failed ones start open). */
export function CycleList({ cycles }: { cycles: Cycle[] }) {
  if (cycles.length === 0) return <p className="muted">No cycles recorded yet.</p>;
  return (
    <ol className="cycles">
      {cycles.map((c) => {
        // The API closes a cycle cut off by a restart and notes it here (JobScheduler.InterruptedNote)
        const interrupted = c.emailError?.startsWith("Interrupted") ?? false;
        return (
        <li key={c.id} className="cycle">
          <details open={c.runs.some((r) => r.status === "Failed")}>
            <summary>
              <span className="cycle-id">#{c.id}</span>
              <span className="cycle-when">{when(c.startedAt)}</span>
              <span className="muted small">{c.trigger}</span>
              <span className="cycle-chips">
                {c.completedAt === null ? (
                  <StatusChip status="Running" />
                ) : (
                  <>
                    {c.runs.length === 0 && !interrupted && <span className="muted small">nothing was due</span>}
                    {c.runs.map((r) => (
                      <span key={r.id} className="cycle-run" title={`${r.jobName}: ${r.status}`}>
                        <StatusChip status={r.status} />
                        <span className="small">{r.jobName}</span>
                      </span>
                    ))}
                    {interrupted && (
                      <span className="cycle-run" title="The API restarted before this cycle finished; unfinished jobs run again in the next cycle">
                        <StatusChip status="Interrupted" />
                      </span>
                    )}
                  </>
                )}
              </span>
              <span className="muted small cycle-email">
                {c.runs.length === 0 || interrupted ? "" : c.emailSent ? "✉ emailed" : c.emailError ? "✉ not sent" : ""}
              </span>
            </summary>
            <div className="cycle-body">
              {c.runs.map((r) => (
                <div key={r.id} className="run">
                  <div className="run-head">
                    <StatusChip status={r.status} />
                    <b>{r.jobName}</b>
                    <span className="muted small">
                      {when(r.startedAt)} · took {took(r.startedAt, r.completedAt)}
                    </span>
                  </div>
                  <p className="run-summary">{r.summary}</p>
                  <Details lines={r.details} />
                </div>
              ))}
              {c.emailError && <p className="form-msg is-error small">Summary email not sent: {c.emailError}</p>}
            </div>
          </details>
        </li>
        );
      })}
    </ol>
  );
}
