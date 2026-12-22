import type { WorkItem } from "./api";

export const KINDS: Record<WorkItem["kind"], { label: string; icon: string; chip: string }> = {
  todo: { label: "To-do", icon: "☐", chip: "chip-skipped" },
  review: { label: "To review", icon: "⚑", chip: "chip-warning" },
  investigate: { label: "Investigate", icon: "?", chip: "chip-running" },
};

export const STATUSES: Record<WorkItem["status"], { label: string; chip: string }> = {
  open: { label: "Open", chip: "chip-never" },
  "in-progress": { label: "In progress", chip: "chip-running" },
  done: { label: "Done", chip: "chip-succeeded" },
  dismissed: { label: "Dismissed", chip: "chip-skipped" },
};

export const PRIORITIES: Record<WorkItem["priority"], string> = { high: "High", normal: "Normal", low: "Low" };

export const AREAS = ["accommodation", "experiences", "events", "site", "api", "admin", "seo", "content"];

const ACRONYMS: Record<string, string> = { api: "API", seo: "SEO" };
export const areaLabel = (a: string) => ACRONYMS[a] ?? a.charAt(0).toUpperCase() + a.slice(1);
