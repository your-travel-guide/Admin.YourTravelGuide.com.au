import type { RunStatus } from "@/lib/api";

const ICON: Record<RunStatus, string> = { Succeeded: "✓", Warning: "!", Failed: "✕", Skipped: "–" };

export function StatusChip({ status }: { status: RunStatus | "Running" | "Never run" | "Interrupted" }) {
  const cls = status === "Running" ? "running" : status === "Never run" ? "never" : status === "Interrupted" ? "warning" : status.toLowerCase();
  const icon = status === "Running" ? "●" : status === "Never run" ? "○" : status === "Interrupted" ? "⏹" : ICON[status];
  return (
    <span className={`chip chip-${cls}`}>
      <span aria-hidden="true">{icon}</span> {status}
    </span>
  );
}

/** Run details: lines starting with ⚠ (warnings from the job) are highlighted. */
export function Details({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <ul className="details">
      {lines.map((d, i) => (
        <li key={i} className={d.startsWith("⚠") ? "is-warn" : undefined}>
          {d.replace(/^⚠\s*/, "")}
        </li>
      ))}
    </ul>
  );
}
