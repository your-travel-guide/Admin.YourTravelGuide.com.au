/** Times are shown in Brisbane time — the API's scheduled jobs run on it (Jobs:TimeZone). */
const TZ = "Australia/Brisbane";

/** The API stores UTC but SQL Server returns it without a zone ("2026-12-18T07:42:48"); treat those as UTC. */
export function toDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function when(iso: string | null | undefined): string {
  const d = toDate(iso);
  if (!d) return "—";
  return d.toLocaleString("en-AU", {
    timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  });
}

export function ago(iso: string | null | undefined, now = Date.now()): string {
  const d = toDate(iso);
  if (!d) return "never";
  const s = Math.round((now - d.getTime()) / 1000);
  const future = s < 0;
  const a = Math.abs(s);
  const text =
    a < 60 ? `${a}s` : a < 3600 ? `${Math.round(a / 60)} min` : a < 172800 ? `${Math.round(a / 3600)} h` : `${Math.round(a / 86400)} days`;
  return future ? `in ${text}` : `${text} ago`;
}

export function took(startIso: string | null | undefined, endIso: string | null | undefined): string {
  const a = toDate(startIso);
  const b = toDate(endIso);
  if (!a || !b) return "";
  const s = Math.max(0, Math.round((b.getTime() - a.getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function bytes(n: number | null | undefined): string {
  if (!n) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function interval(hours: number): string {
  if (hours % 168 === 0) return hours === 168 ? "Weekly" : `Every ${hours / 168} weeks`;
  if (hours % 24 === 0) return hours === 24 ? "Daily" : `Every ${hours / 24} days`;
  return `Every ${hours} h`;
}
