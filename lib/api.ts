import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getToken } from "./session";

const API_BASE = (process.env.API_BASE_URL ?? "http://localhost:5035").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** The browser's IP, passed on so the API's audit log records who really made the change. */
async function clientIp(): Promise<string | undefined> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || undefined;
}

async function message(res: Response): Promise<string> {
  try {
    const body = await res.json();
    // Validation problems list what is wrong per field; their title is only "One or more validation errors occurred."
    const errors = body?.errors ? Object.values(body.errors as Record<string, string[]>).flat() : [];
    if (errors.length) return errors.map((e) => (/[.!?]$/.test(e) ? e : `${e}.`)).join(" ");
    return body?.message ?? body?.detail ?? body?.title ?? `The API returned ${res.status}.`;
  } catch {
    return `The API returned ${res.status}.`;
  }
}

/**
 * Calls the API as the signed-in admin. A missing or rejected session (expired, signed out elsewhere, account
 * deactivated) sends the browser to /signout, which clears the cookie and shows the login page.
 */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  if (!token) redirect("/signout?reason=expired");

  const ip = await clientIp();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${token}`,
        ...(ip ? { "X-Forwarded-For": ip } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(503, `Can't reach the API at ${API_BASE}. Is it running?`);
  }

  if (res.status === 401) redirect("/signout?reason=expired");
  if (!res.ok) throw new ApiError(res.status, await message(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Sign-in is the one call made without a session. */
export async function apiLogin(email: string, password: string) {
  const ip = await clientIp();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/admin/auth/login`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...(ip ? { "X-Forwarded-For": ip } : {}) },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return { ok: false as const, message: `Can't reach the API at ${API_BASE}. Is it running?` };
  }
  if (!res.ok) return { ok: false as const, message: await message(res) };
  return { ok: true as const, data: (await res.json()) as { token: string; expiresAt: string; user: AdminUser } };
}

// ── Types returned by the API ────────────────────────────────────────────────

export type AdminUser = {
  id: number;
  email: string;
  displayName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  lockoutUntil: string | null;
  createdAt: string;
};

export type RunStatus = "Succeeded" | "Warning" | "Failed" | "Skipped";

export type JobState = {
  name: string;
  key: string;
  enabled: boolean;
  intervalHours: number;
  lastSuccessAt: string | null;
  nextDueAt: string | null;
  lastRun: { startedAt: string; status: RunStatus; summary: string } | null;
};

export type JobsResponse = {
  status: {
    environment: string;
    running: boolean;
    current: { cycleId: number | null; trigger: string | null; job: string | null; jobStartedAt: string | null } | null;
    nextScheduledAt: string;
    jobs: JobState[];
  };
  agodaFeed: {
    running: boolean;
    latest: {
      trigger: string;
      startedAt: string;
      completedAt: string;
      folder: string;
      zipBytes: number;
      files: { name: string; bytes: number }[];
    } | null;
  };
};

export type JobRun = {
  id: number;
  jobName: string;
  startedAt: string;
  completedAt: string;
  status: RunStatus;
  summary: string;
  details: string[];
};

export type Cycle = {
  id: number;
  trigger: string;
  startedAt: string;
  completedAt: string | null;
  emailSent: boolean;
  emailError: string | null;
  runs: JobRun[];
};

export type Paged<T> = { total: number; page: number; pageSize: number; items: T[] };

export type Site = { siteId: number; siteName: string; domain: string; isActive: boolean };

export type Pin = {
  id: number;
  siteId: number;
  hotelId: number;
  hotelName: string;
  city: string | null;
  starRating: number | null;
  reviews: number | null;
  ratingAverage: number | null;
  photo: string | null;
  inLatestFeed: boolean | null;
  category: string;
  sortOrder: number;
  note: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

/** A property the API thinks could be a Family or Couples pick (GET /api/admin/pins/suggestions). */
export type PinSuggestion = {
  hotelId: number;
  hotelName: string;
  city: string | null;
  type: string | null;
  starRating: number | null;
  rooms: number | null;
  reviews: number | null;
  ratingAverage: number | null;
  photo: string | null;
  score: number;
  reasons: string[];
  suggestedNote: string;
  /** Other categories the hotel is already pinned in on this site. */
  pinnedAs: string[];
  dismissedAt: string | null;
};

export type HotelLookup = {
  hotelId: number;
  hotelName: string;
  city: string | null;
  state: string | null;
  countryIso: string | null;
  cityId: number | null;
  type: string | null;
  starRating: number | null;
  rooms: number | null;
  reviews: number | null;
  ratingAverage: number | null;
  photo: string | null;
  inLatestFeed: boolean;
  /** In one of the site's Agoda cities — only these can show in the site's listings. */
  inSiteArea: boolean;
};

export type AuditEntry = {
  id: number;
  at: string;
  userId: number | null;
  userEmail: string | null;
  action: string;
  target: string | null;
  details: string | null;
  ipAddress: string | null;
};

export type HotelFacts = {
  starRating: number | null;
  accommodationType: string | null;
  numberOfRooms: number | null;
  yearOpened: number | null;
  yearRenovated: number | null;
};

export type HotelOverrideItem = {
  hotelId: number;
  name: string;
  city: string | null;
  photo: string | null;
  starRating: number | null;
  overrideStars: number | null;
  reviews: number | null;
  ratingAverage: number | null;
  inLatestFeed: boolean;
  hasFactOverrides: boolean;
  hasDescription: boolean;
  hasDraft: boolean;
  lastAiError: string | null;
  updatedAt: string | null;
};

export type HotelOverrideList = Paged<HotelOverrideItem> & { hasArea: boolean; webSearch: boolean; autoPublish: boolean };

/** What another site has saved for a hotel (GET override → otherSites). */
export type HotelOtherSite = {
  siteId: number;
  details: HotelFacts;
  hasDetails: boolean;
  hasDescription: boolean;
  descriptionPreview: string | null;
  descriptionSource: string | null;
  publishedAt: string | null;
  hasDraft: boolean;
  updatedAt: string;
};

export type HotelOverrideView = {
  hotelId: number;
  name: string;
  city: string | null;
  address: string | null;
  photo: string | null;
  inLatestFeed: boolean;
  reviewScore: number | null;
  reviewCount: number | null;
  agodaOverview: string | null;
  agoda: HotelFacts;
  override: HotelFacts;
  description: string | null;
  metaDescription: string | null;
  highlights: string[];
  descriptionSource: "manual" | "ai" | null;
  publishedAt: string | null;
  draftDescription: string | null;
  draftMetaDescription: string | null;
  draftHighlights: string[];
  draftModel: string | null;
  draftSources: { title: string; url: string }[];
  draftCreatedAt: string | null;
  lastAiAttemptAt: string | null;
  lastAiError: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

// ── Work items ───────────────────────────────────────────────────────────────

export type WorkItem = {
  id: number;
  kind: "todo" | "review" | "investigate";
  title: string;
  details: string | null;
  status: "open" | "in-progress" | "done" | "dismissed";
  priority: "low" | "normal" | "high";
  siteId: number | null;
  area: string | null;
  link: string | null;
  source: string;
  sourceRef: string | null;
  data: string | null;
  timesFlagged: number;
  resolution: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string;
  resolvedBy: string | null;
  resolvedAt: string | null;
};

export type WorkItemCounts = { open: number; inProgress: number; done: number; dismissed: number; review: number };

export type WorkItemList = Paged<WorkItem> & { counts: WorkItemCounts; areas: string[] };

// ── Viator experience text (dbo.ExperienceOverride) ─────────────────────────

export type ExperienceListItem = {
  experienceId: string;
  productCode: string;
  viatorTitle: string | null;
  status: string | null;
  effectiveTitle: string | null;
  effectiveSource: string | null;
  hasAdmin: boolean;
  hasAi: boolean;
  sourceRows: number;
  slug: string | null;
  photo: string | null;
  adminUpdatedAt: string | null;
  tags: string[];
  location: ExperienceLocation;
  areas: string[];
};

/** unset: matched by town name in the text; coast: entire coast; areas: the listed areas. */
export type ExperienceLocation = "unset" | "coast" | "areas";

export type TagEffect = "none" | "promote" | "exclude" | "hide";

export type TagType = {
  tagTypeId: number;
  code: string;
  name: string;
  description: string | null;
  color: string | null;
  effect: TagEffect;
  sortOrder: number;
  isActive: boolean;
  usedCount: number;
};

export type SiteArea = { slug: string; name: string };

export type ExperienceMeta = { tagTypes: TagType[]; areas: SiteArea[] };

export type ExperienceTags = {
  tagTypeIds: number[];
  location: ExperienceLocation;
  areas: string[];
  locationUpdatedAt: string | null;
  locationUpdatedBy: string | null;
};

export type ExperienceOverrideRow = {
  experienceOverrideId: number;
  dataSourceId: number;
  dataSourceName: string;
  sortOrder: number;
  slug: string | null;
  oldSlug: string | null;
  title: string | null;
  description: string | null;
  lastUpdated: string;
};

export type ExperienceView = {
  product: {
    experienceId: string;
    productCode: string;
    title: string | null;
    description: string | null;
    status: string | null;
    productUrl: string | null;
    photo: string | null;
  };
  /** Best first: rows[0] is what the site shows. */
  rows: ExperienceOverrideRow[];
  shownSource: string;
  tags: ExperienceTags;
};

/** DataSourceId the admin site writes (dbo.DataSource 4 = AdminUpdate). */
export const ADMIN_DATA_SOURCE = 4;
