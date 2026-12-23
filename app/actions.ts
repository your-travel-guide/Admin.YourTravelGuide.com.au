"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, apiLogin, ApiError } from "@/lib/api";
import { clearSession, setSession } from "@/lib/session";
import { PIN_LABELS } from "@/lib/pins";
import { SITE_COOKIE } from "@/lib/site";
import { DESTINATION_TEXT, onSite as contentOnSite, type ContentChange } from "@/lib/content";

/** What every form action returns to its form (see components/ActionForm.tsx). */
export type ActionState = { ok: boolean; message: string } | undefined;

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const num = (fd: FormData, key: string) => {
  const v = str(fd, key);
  return v === "" ? undefined : Number(v);
};

/** Runs an API call for a form; API errors become a message, redirects (e.g. expired session) pass through. */
async function attempt(work: () => Promise<string>): Promise<ActionState> {
  try {
    const message = await work();
    refresh();
    return { ok: true, message };
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, message: e.message };
    throw e;
  }
}

// ── Sign-in ──────────────────────────────────────────────────────────────────

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email");
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { ok: false, message: "Enter your email and password." };

  const result = await apiLogin(email, password);
  if (!result.ok) return { ok: false, message: result.message };

  await setSession(result.data.token, result.data.expiresAt);
  const next = str(fd, "next");
  // Only same-site paths, so the login page can't be used to bounce people elsewhere
  redirect(next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/");
}

export async function signOut() {
  await clearSession();
  redirect("/login?reason=signed-out");
}

export async function signOutEverywhere() {
  try {
    await api("/api/admin/auth/sign-out-everywhere", { method: "POST" });
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
  }
  await clearSession();
  redirect("/login?reason=signed-out");
}

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const currentPassword = String(fd.get("currentPassword") ?? "");
  const newPassword = String(fd.get("newPassword") ?? "");
  if (newPassword !== String(fd.get("confirmPassword") ?? ""))
    return { ok: false, message: "The new passwords don't match." };
  try {
    await api("/api/admin/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, message: e.message };
    throw e;
  }
  // The API has signed out every session, including this one
  await clearSession();
  redirect("/login?reason=password-changed");
}

// ── Jobs ─────────────────────────────────────────────────────────────────────

export async function runJobs(_: ActionState, fd: FormData): Promise<ActionState> {
  const jobs = str(fd, "jobs").split(",").map((j) => j.trim()).filter(Boolean);
  const force = str(fd, "force") === "true";
  return attempt(async () => {
    await api("/api/admin/jobs/run", { method: "POST", body: JSON.stringify({ jobs, force }) });
    return "Started. This page updates while it runs, and the summary is emailed when it finishes.";
  });
}

export async function sendTestEmail(): Promise<ActionState> {
  return attempt(async () => (await api<{ message: string }>("/api/admin/jobs/test-email", { method: "POST" })).message);
}

// ── Hotel pins ───────────────────────────────────────────────────────────────

/** Pin changes reply with whether the public site dropped its cached hotel data (see the API's SiteCacheNotifier). */
type PinChange = { pin: { hotelName: string; category: string }; siteRefreshProblem: string | null };

const onSite = (r: { siteRefreshProblem: string | null }) =>
  r.siteRefreshProblem ? ` It will show on the site within 30 minutes (${r.siteRefreshProblem}).` : " The site is updated.";

export async function addPin(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<PinChange>("/api/admin/pins", {
      method: "POST",
      body: JSON.stringify({
        siteId: num(fd, "siteId"),
        hotelId: num(fd, "hotelId"),
        category: str(fd, "category"),
        sortOrder: num(fd, "sortOrder") ?? 100,
        note: str(fd, "note") || null,
        isActive: true,
      }),
    });
    return `${r.pin.hotelName} pinned as ${PIN_LABELS[r.pin.category]?.label ?? r.pin.category}.${onSite(r)}`;
  });
}

export async function dismissPinSuggestion(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api("/api/admin/pins/suggestions/dismiss", {
      method: "POST",
      body: JSON.stringify({ siteId: num(fd, "siteId"), hotelId: num(fd, "hotelId"), category: str(fd, "category") }),
    });
    return `${str(fd, "hotelName")} won't be suggested again.`;
  });
}

export async function restorePinSuggestion(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const q = new URLSearchParams({ siteId: str(fd, "siteId"), hotelId: str(fd, "hotelId"), category: str(fd, "category") });
    await api(`/api/admin/pins/suggestions/dismiss?${q}`, { method: "DELETE" });
    return `${str(fd, "hotelName")} will be suggested again.`;
  });
}

export async function updatePin(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<PinChange>(`/api/admin/pins/${num(fd, "id")}`, {
      method: "PUT",
      body: JSON.stringify({
        category: str(fd, "category") || null,
        sortOrder: num(fd, "sortOrder") ?? null,
        note: str(fd, "note"),
        isActive: fd.has("isActive") ? str(fd, "isActive") === "true" : null,
      }),
    });
    return `Saved.${onSite(r)}`;
  });
}

export async function setPinActive(_: ActionState, fd: FormData): Promise<ActionState> {
  const active = str(fd, "isActive") === "true";
  return attempt(async () => {
    const r = await api<PinChange>(`/api/admin/pins/${num(fd, "id")}`, { method: "PUT", body: JSON.stringify({ isActive: active }) });
    return `${active ? "Shown." : "Hidden."}${onSite(r)}`;
  });
}

export async function deletePin(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<PinChange>(`/api/admin/pins/${num(fd, "id")}`, { method: "DELETE" });
    return `Pin removed.${onSite(r)}`;
  });
}

// ── Site being edited ───────────────────────────────────────────────────────

/** Sidebar site switcher: remembers the choice for a year and reloads the page the admin was on. */
export async function chooseSite(fd: FormData) {
  const siteId = num(fd, "siteId");
  if (siteId && Number.isInteger(siteId)) {
    (await cookies()).set(SITE_COOKIE, String(siteId), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  const back = str(fd, "back");
  redirect(back.startsWith("/") && !back.startsWith("//") ? back : "/");
}

// ── Accommodation overrides & descriptions ──────────────────────────────────

type HotelChange = { hotel: { name: string }; siteRefreshProblem: string | null };
const hotelPath = (fd: FormData, rest = "override") => `/api/admin/hotels/${num(fd, "hotelId")}/${rest}?siteId=${num(fd, "siteId")}`;

const FACTS = ["starRating", "accommodationType", "numberOfRooms", "yearOpened", "yearRenovated"] as const;

/** Facts: a filled field sets the override, an emptied one clears it. */
export async function saveHotelFacts(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const body: Record<string, unknown> = { clear: [] as string[] };
    for (const f of FACTS) {
      const v = str(fd, f);
      if (v === "") (body.clear as string[]).push(f);
      else body[f] = f === "accommodationType" ? v : Number(v);
    }
    const r = await api<HotelChange>(hotelPath(fd), { method: "PUT", body: JSON.stringify(body) });
    return `Saved.${onSite(r)}`;
  });
}

/** The published description (written or edited by hand). Emptying the description removes it from the site. */
export async function saveHotelDescription(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const description = String(fd.get("description") ?? "").replace(/\r/g, "").trim();
    const highlights = String(fd.get("highlights") ?? "").split("\n").map((h) => h.trim()).filter(Boolean);
    const body = description
      ? { description, metaDescription: str(fd, "metaDescription") || null, highlights, clear: str(fd, "metaDescription") ? [] : ["metaDescription"] }
      : { clear: ["description"] };
    const r = await api<HotelChange>(hotelPath(fd), { method: "PUT", body: JSON.stringify(body) });
    return `${description ? "Description published" : "Description removed; Agoda's shows again"}.${onSite(r)}`;
  });
}

export async function generateHotelDescription(_: ActionState, fd: FormData): Promise<ActionState> {
  const publish = str(fd, "publish") === "true";
  return attempt(async () => {
    const r = await api<HotelChange>(`${hotelPath(fd, "describe")}&publish=${publish}`, { method: "POST" });
    return publish ? `New description written and published.${onSite(r)}` : "Draft written. Review it below, then publish or discard it.";
  });
}

export async function publishHotelDraft(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<HotelChange>(hotelPath(fd, "draft/publish"), { method: "POST" });
    return `Draft published.${onSite(r)}`;
  });
}

/** Replaces this site's details and/or description with another site's. */
export async function copyHotelOverride(_: ActionState, fd: FormData): Promise<ActionState> {
  const what = str(fd, "what");
  return attempt(async () => {
    const r = await api<HotelChange>(`${hotelPath(fd, "override/copy")}&fromSiteId=${num(fd, "fromSiteId")}&what=${what}`, { method: "POST" });
    const copied = what === "details" ? "Details" : what === "description" ? "Description" : "Details and description";
    return `${copied} copied from ${str(fd, "fromSiteName")}.${onSite(r)}`;
  });
}

export async function discardHotelDraft(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(hotelPath(fd, "draft"), { method: "DELETE" });
    return "Draft discarded.";
  });
}

// ── Viator experience text ───────────────────────────────────────────────────

type ExperienceChange = { siteRefreshProblem: string | null };
const experiencePath = (fd: FormData) => `/api/admin/experiences/${encodeURIComponent(str(fd, "experienceId"))}/override?siteId=${num(fd, "siteId")}`;
const experienceOnSite = (r: ExperienceChange) =>
  r.siteRefreshProblem ? ` The site will show it within the hour (${r.siteRefreshProblem}).` : " The site shows it now.";

/** Adds or updates this site's admin text (DataSourceId 4). Blank fields are filled from the next-best source. */
export async function saveExperienceOverride(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const body = {
      title: str(fd, "title") || null,
      description: String(fd.get("description") ?? "").replace(/\r/g, "").trim() || null,
    };
    const r = await api<ExperienceChange>(experiencePath(fd), { method: "PUT", body: JSON.stringify(body) });
    return `Saved.${experienceOnSite(r)}`;
  });
}

export async function deleteExperienceOverride(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<ExperienceChange>(experiencePath(fd), { method: "DELETE" });
    return `Admin text deleted; the next source shows again.${experienceOnSite(r)}`;
  });
}

/** Replaces this site's tags and location for one experience. */
export async function saveExperienceTags(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const location = str(fd, "location") || "unset";
    const body = {
      tagTypeIds: fd.getAll("tagTypeId").map(Number).filter(Number.isInteger),
      location,
      areas: location === "areas" ? fd.getAll("area").map(String) : [],
    };
    const r = await api<ExperienceChange>(experiencePath(fd).replace("/override?", "/tags?"), { method: "PUT", body: JSON.stringify(body) });
    return `Tags and location saved.${experienceOnSite(r)}`;
  });
}

function tagTypeBody(fd: FormData) {
  return {
    name: str(fd, "name"),
    code: str(fd, "code") || null,
    description: str(fd, "description") || null,
    color: str(fd, "color") || null,
    effect: str(fd, "effect") || "none",
    sortOrder: num(fd, "sortOrder") ?? null,
    isActive: fd.has("isActiveField") ? fd.get("isActive") === "on" : null,
  };
}

export async function createTagType(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const t = await api<{ name: string; code: string }>("/api/admin/experiences/tag-types", { method: "POST", body: JSON.stringify(tagTypeBody(fd)) });
    return `Added "${t.name}" (${t.code}).`;
  });
}

export async function updateTagType(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/api/admin/experiences/tag-types/${num(fd, "tagTypeId")}`, { method: "PUT", body: JSON.stringify(tagTypeBody(fd)) });
    return "Saved.";
  });
}

export async function deleteTagType(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/api/admin/experiences/tag-types/${num(fd, "tagTypeId")}`, { method: "DELETE" });
    return "Tag deleted.";
  });
}

// ── Work items ──────────────────────────────────────────────────────────────

type SavedItem = { id: number; title: string };

/** The item fields from a form; empty optional fields are cleared on edit. */
function workItemBody(fd: FormData, editing: boolean) {
  const body: Record<string, unknown> = { clear: [] as string[] };
  const clear = body.clear as string[];
  for (const k of ["title", "kind", "priority", "status"] as const) if (fd.has(k) && str(fd, k)) body[k] = str(fd, k);
  for (const k of ["details", "area", "link", "resolution"] as const) {
    if (!fd.has(k)) continue;
    const v = k === "details" || k === "resolution" ? String(fd.get(k) ?? "").replace(/\r/g, "").trim() : str(fd, k);
    if (v) body[k] = v;
    else if (editing) clear.push(k);
  }
  if (fd.has("siteId")) {
    const site = num(fd, "siteId");
    if (site) body.siteId = site;
    else if (editing) clear.push("siteId");
  }
  return body;
}

export async function createWorkItem(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const item = await api<SavedItem>("/api/admin/work-items", { method: "POST", body: JSON.stringify(workItemBody(fd, false)) });
    return `Added #${item.id}.`;
  });
}

export async function updateWorkItem(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api<SavedItem>(`/api/admin/work-items/${num(fd, "id")}`, { method: "PUT", body: JSON.stringify(workItemBody(fd, true)) });
    return "Saved.";
  });
}

/** Quick status buttons on the list (status comes from the clicked button). */
export async function setWorkItemStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const status = str(fd, "status");
  return attempt(async () => {
    await api(`/api/admin/work-items/${num(fd, "id")}`, { method: "PUT", body: JSON.stringify({ status }) });
    return status === "done" ? "Marked done." : status === "dismissed" ? "Dismissed." : status === "in-progress" ? "Started." : "Reopened.";
  });
}

// ── Event review ─────────────────────────────────────────────────────────────

export async function approveEventChange(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<{ message: string } & ContentChange>(`/api/admin/content/event-review/${num(fd, "id")}/approve`, {
      method: "POST",
      body: JSON.stringify({ startDate: str(fd, "startDate") || null, endDate: str(fd, "endDate") || null }),
    });
    return `${r.message}${contentOnSite(r)}`;
  });
}

export async function rejectEventChange(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => (await api<{ message: string }>(`/api/admin/content/event-review/${num(fd, "id")}/reject`, { method: "POST" })).message);
}

export async function deleteWorkItem(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await api(`/api/admin/work-items/${num(fd, "id")}`, { method: "DELETE" });
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, message: e.message };
    throw e;
  }
  redirect("/work-items");
}

// ── Users ────────────────────────────────────────────────────────────────────

export async function createUser(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const user = await api<{ email: string }>("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({ email: str(fd, "email"), displayName: str(fd, "displayName"), password: String(fd.get("password") ?? "") }),
    });
    return `Account created for ${user.email}. Give them the password securely; they can change it under Account.`;
  });
}

export async function setUserActive(_: ActionState, fd: FormData): Promise<ActionState> {
  const active = str(fd, "isActive") === "true";
  return attempt(async () => {
    await api(`/api/admin/users/${num(fd, "id")}`, { method: "PUT", body: JSON.stringify({ isActive: active }) });
    return active ? "Account reactivated." : "Account deactivated and signed out everywhere.";
  });
}

export async function resetUserPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/api/admin/users/${num(fd, "id")}/reset-password`, {
      method: "POST",
      body: JSON.stringify({ newPassword: String(fd.get("newPassword") ?? "") }),
    });
    return "Password reset. They've been signed out everywhere.";
  });
}

// ── Site content: guides, guide categories, FAQs ─────────────────────────────


// ── Destination pages and page text (sql/039) ─────────────────────────────

export async function saveDestination(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<ContentChange>(`/api/admin/sites/${num(fd, "siteId")}/destinations/${encodeURIComponent(str(fd, "slug"))}`, {
      method: "PUT",
      body: JSON.stringify({
        ...Object.fromEntries(DESTINATION_TEXT.map((f) => [f, orNull(text(fd, f))])),
        latitude: num(fd, "latitude") ?? null,
        longitude: num(fd, "longitude") ?? null,
        contentUpdatedOn: orNull(str(fd, "contentUpdatedOn")),
        isActive: fd.get("isActive") === "on",
      }),
    });
    return `Saved.${contentOnSite(r)}`;
  });
}

export async function deleteDestination(_: ActionState, fd: FormData): Promise<ActionState> {
  const result = await attempt(async () => {
    await api(`/api/admin/sites/${num(fd, "siteId")}/destinations/${encodeURIComponent(str(fd, "slug"))}`, { method: "DELETE" });
    return "Deleted.";
  });
  if (result?.ok) redirect("/destinations");
  return result;
}

/** One group of page texts. Blank goes back to the shared default; "Show nothing" saves an empty text. */
export async function saveSiteText(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const keys = [...fd.keys()].filter((k) => k.startsWith("text:")).map((k) => k.slice(5));
    const values = Object.fromEntries(keys.map((k) => [k, fd.get(`hide:${k}`) === "on" ? "" : orNull(text(fd, `text:${k}`))]));
    const r = await api<ContentChange & { changed: number }>(`/api/admin/sites/${num(fd, "siteId")}/text`, {
      method: "PUT",
      body: JSON.stringify({ values }),
    });
    return r.changed === 0 ? "Nothing had changed." : `Saved ${r.changed} ${r.changed === 1 ? "change" : "changes"}.${contentOnSite(r)}`;
  });
}

// ── Home page rows (sql/041) ───────────────────────────────────────────────

const homeRowsPath = (fd: FormData) => `/api/admin/sites/${num(fd, "siteId")}/home-rows`;

/** Adds a row, or updates it when the form has its homeRowId. */
export async function saveHomeRow(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const id = num(fd, "homeRowId");
    const r = await api<ContentChange>(id ? `${homeRowsPath(fd)}/${id}` : homeRowsPath(fd), {
      method: id ? "PUT" : "POST",
      body: JSON.stringify({
        kind: str(fd, "kind"),
        sortOrder: num(fd, "sortOrder") ?? 100,
        isActive: fd.get("isActive") === "on",
        eyebrow: str(fd, "eyebrow"),
        title: str(fd, "title"),
        subtitle: str(fd, "subtitle"),
        moreLabel: str(fd, "moreLabel"),
        color: fd.get("brandColor") === "on" ? null : str(fd, "color"),
        background: str(fd, "background"),
        areaSlug: str(fd, "areaSlug"),
        pinCategory: str(fd, "pinCategory"),
        searchText: str(fd, "searchText"),
        minStars: num(fd, "minStars") ?? null,
        minRating: num(fd, "minRating") ?? null,
        maxPrice: num(fd, "maxPrice") ?? null,
        sortBy: str(fd, "sortBy"),
      }),
    });
    return `${id ? "Saved" : "Row added"}.${contentOnSite(r)}`;
  });
}

export async function deleteHomeRow(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<ContentChange>(`${homeRowsPath(fd)}/${num(fd, "homeRowId")}`, { method: "DELETE" });
    return `Deleted.${contentOnSite(r)}`;
  });
}

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").replace(/\r/g, "").trim();
const orNull = (s: string) => (s === "" ? null : s);

function guideBody(fd: FormData) {
  const n = (k: string) => (str(fd, k) === "" ? null : Number(str(fd, k)));
  return {
    siteId: num(fd, "siteId"),
    slug: str(fd, "slug"),
    categoryId: n("categoryId"),
    sortOrder: num(fd, "sortOrder") ?? 0,
    navOrder: n("navOrder"),
    title: str(fd, "title"),
    emoji: orNull(str(fd, "emoji")),
    blurb: orNull(text(fd, "blurb")),
    intro: orNull(text(fd, "intro")),
    metaTitle: orNull(str(fd, "metaTitle")),
    metaDescription: orNull(text(fd, "metaDescription")),
    socialTitle: orNull(str(fd, "socialTitle")),
    keywords: orNull(str(fd, "keywords")),
    body: text(fd, "body"),
    staysArea: orNull(str(fd, "staysArea")),
    venueName: orNull(str(fd, "venueName")),
    venueLat: n("venueLat"),
    venueLon: n("venueLon"),
    experienceQuery: orNull(str(fd, "experienceQuery")),
    experienceTitle: orNull(str(fd, "experienceTitle")),
    experienceIntro: orNull(text(fd, "experienceIntro")),
    experienceEmoji: orNull(str(fd, "experienceEmoji")),
    publishedOn: orNull(str(fd, "publishedOn")),
    contentUpdatedOn: orNull(str(fd, "contentUpdatedOn")),
    isActive: fd.get("isActive") === "on",
  };
}

export async function saveGuide(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = num(fd, "guideId");
  let created: number | undefined;
  const result = await attempt(async () => {
    const r = await api<ContentChange & { guide: { guideId: number } }>(id ? `/api/admin/content/guides/${id}` : "/api/admin/content/guides", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(guideBody(fd)),
    });
    if (!id) created = r.guide.guideId;
    return `Saved.${contentOnSite(r)}`;
  });
  if (created) redirect(`/guides/${created}`);
  return result;
}

export async function deleteGuide(_: ActionState, fd: FormData): Promise<ActionState> {
  const result = await attempt(async () => {
    await api(`/api/admin/content/guides/${num(fd, "guideId")}`, { method: "DELETE" });
    return "Deleted.";
  });
  if (result?.ok) redirect("/guides");
  return result;
}

export async function copyGuide(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<{ guideId: number }>(`/api/admin/content/guides/${num(fd, "guideId")}/copy`, {
      method: "POST",
      body: JSON.stringify({ siteId: num(fd, "toSiteId") }),
    });
    return `Copied as guide #${r.guideId} (switched off until you're ready). Switch site in the sidebar to edit it.`;
  });
}

function eventBody(fd: FormData) {
  const n = (k: string) => (str(fd, k) === "" ? null : Number(str(fd, k)));
  return {
    siteId: num(fd, "siteId"),
    slug: str(fd, "slug"),
    name: str(fd, "name"),
    shortName: orNull(str(fd, "shortName")),
    emoji: orNull(str(fd, "emoji")),
    category: orNull(str(fd, "category")),
    accent: str(fd, "accent") || "#f4830f",
    locationLabel: orNull(str(fd, "locationLabel")),
    startDate: orNull(str(fd, "startDate")),
    endDate: orNull(str(fd, "endDate")),
    stayCheckIn: orNull(str(fd, "stayCheckIn")),
    stayCheckOut: orNull(str(fd, "stayCheckOut")),
    areaSlug: str(fd, "areaSlug"),
    venueName: str(fd, "venueName"),
    venueLat: n("venueLat") ?? 0,
    venueLon: n("venueLon") ?? 0,
    instagram: orNull(str(fd, "instagram")),
    officialUrl: orNull(str(fd, "officialUrl")),
    schemaType: str(fd, "schemaType") || "Event",
    organizerName: orNull(str(fd, "organizerName")),
    organizerUrl: orNull(str(fd, "organizerUrl")),
    performers: orNull(text(fd, "performers")),
    title: str(fd, "title"),
    blurb: orNull(text(fd, "blurb")),
    intro: orNull(text(fd, "intro")),
    schemaDescription: orNull(text(fd, "schemaDescription")),
    body: text(fd, "body"),
    metaTitle: orNull(str(fd, "metaTitle")),
    metaDescription: orNull(text(fd, "metaDescription")),
    socialTitle: orNull(str(fd, "socialTitle")),
    socialDescription: orNull(text(fd, "socialDescription")),
    keywords: orNull(str(fd, "keywords")),
    sortOrder: num(fd, "sortOrder") ?? 0,
    contentUpdatedOn: orNull(str(fd, "contentUpdatedOn")),
    isActive: fd.get("isActive") === "on",
  };
}

export async function saveEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = num(fd, "eventId");
  let created: number | undefined;
  const result = await attempt(async () => {
    const r = await api<ContentChange & { event: { eventId: number } }>(id ? `/api/admin/content/events/${id}` : "/api/admin/content/events", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(eventBody(fd)),
    });
    if (!id) created = r.event.eventId;
    return `Saved.${contentOnSite(r)}`;
  });
  if (created) redirect(`/events/${created}`);
  return result;
}

export async function deleteEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  const result = await attempt(async () => {
    await api(`/api/admin/content/events/${num(fd, "eventId")}`, { method: "DELETE" });
    return "Deleted.";
  });
  if (result?.ok) redirect("/events");
  return result;
}

export async function copyEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<{ eventId: number }>(`/api/admin/content/events/${num(fd, "eventId")}/copy`, {
      method: "POST",
      body: JSON.stringify({ siteId: num(fd, "toSiteId") }),
    });
    return `Copied as event #${r.eventId} (switched off until you're ready). Switch site in the sidebar to edit it.`;
  });
}

function categoryBody(fd: FormData) {
  return {
    siteId: num(fd, "siteId"),
    name: str(fd, "name"),
    label: str(fd, "label"),
    accent: str(fd, "accent"),
    hoverAccent: str(fd, "hoverAccent"),
    bg: str(fd, "bg"),
    border: str(fd, "border"),
    sortOrder: num(fd, "sortOrder") ?? 0,
  };
}

export async function saveGuideCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = num(fd, "categoryId");
  return attempt(async () => {
    const r = await api<ContentChange>(id ? `/api/admin/content/guide-categories/${id}` : "/api/admin/content/guide-categories", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(categoryBody(fd)),
    });
    return `Saved.${contentOnSite(r)}`;
  });
}

export async function deleteGuideCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<ContentChange>(`/api/admin/content/guide-categories/${num(fd, "categoryId")}`, { method: "DELETE" });
    return `Deleted; its guides are now under "More Guides".${contentOnSite(r)}`;
  });
}

export async function saveFaq(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = num(fd, "faqId");
  return attempt(async () => {
    const body = {
      siteId: num(fd, "siteId"),
      pageKey: str(fd, "pageKey") || "faq",
      category: orNull(str(fd, "category")),
      sortOrder: num(fd, "sortOrder") ?? 0,
      question: str(fd, "question"),
      answer: text(fd, "answer"),
      schemaText: orNull(text(fd, "schemaText")),
      ctaLabel: orNull(str(fd, "ctaLabel")),
      ctaHref: orNull(str(fd, "ctaHref")),
      isActive: fd.has("isActiveField") ? fd.get("isActive") === "on" : true,
    };
    const r = await api<ContentChange>(id ? `/api/admin/content/faqs/${id}` : "/api/admin/content/faqs", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    });
    return `${id ? "Saved" : "Added"}.${contentOnSite(r)}`;
  });
}

export async function deleteFaq(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<ContentChange>(`/api/admin/content/faqs/${num(fd, "faqId")}`, { method: "DELETE" });
    return `Deleted.${contentOnSite(r)}`;
  });
}

// ── Site settings (white label: branding + destination areas, sql/035) ─────

export async function saveSiteBranding(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<ContentChange>(`/api/admin/sites/${num(fd, "siteId")}/branding`, {
      method: "PUT",
      body: JSON.stringify({
        brandName: str(fd, "brandName"),
        logoPrefix: String(fd.get("logoPrefix") ?? ""),
        logoHighlight: str(fd, "logoHighlight"),
        logoSuffix: String(fd.get("logoSuffix") ?? ""),
        regionName: str(fd, "regionName"),
        stateName: str(fd, "stateName"),
        baseUrl: str(fd, "baseUrl"),
        tagline: str(fd, "tagline"),
        primaryColor: str(fd, "primaryColor"),
        primaryDark: str(fd, "primaryDark"),
        primaryTint: str(fd, "primaryTint"),
        highlightPlaces: String(fd.get("highlightPlaces") ?? ""),
        broadPlaces: String(fd.get("broadPlaces") ?? ""),
        agodaCityIds: str(fd, "agodaCityIds"),
        contactEmail: str(fd, "contactEmail"),
      }),
    });
    return `Saved.${contentOnSite(r)}`;
  });
}

export async function saveSiteArea(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const slug = str(fd, "slug").toLowerCase();
    const r = await api<ContentChange>(`/api/admin/sites/${num(fd, "siteId")}/areas/${encodeURIComponent(slug)}`, {
      method: "PUT",
      body: JSON.stringify({
        name: str(fd, "name"),
        sortOrder: num(fd, "sortOrder") ?? 0,
        emoji: str(fd, "emoji"),
        color: str(fd, "color"),
        towns: str(fd, "towns"),
        minLat: num(fd, "minLat") ?? null,
        minLon: num(fd, "minLon") ?? null,
        maxLat: num(fd, "maxLat") ?? null,
        maxLon: num(fd, "maxLon") ?? null,
      }),
    });
    return `Saved ${slug}.${contentOnSite(r)}`;
  });
}

export async function deleteSiteArea(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const r = await api<ContentChange>(`/api/admin/sites/${num(fd, "siteId")}/areas/${encodeURIComponent(str(fd, "slug"))}`, { method: "DELETE" });
    return `Deleted.${contentOnSite(r)}`;
  });
}
