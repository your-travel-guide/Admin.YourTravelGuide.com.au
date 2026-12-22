/** Site content (guides, guide categories, FAQs): Content.* tables via /api/admin/content. */

export interface GuideCategory {
  categoryId: number;
  siteId: number;
  name: string;
  label: string;
  accent: string;
  hoverAccent: string;
  bg: string;
  border: string;
  sortOrder: number;
}

export interface Guide {
  guideId: number;
  siteId: number;
  slug: string;
  categoryId: number | null;
  sortOrder: number;
  navOrder: number | null;
  title: string;
  emoji: string | null;
  blurb: string | null;
  intro: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  socialTitle: string | null;
  keywords: string | null;
  body: string;
  staysArea: string | null;
  venueName: string | null;
  venueLat: number | null;
  venueLon: number | null;
  experienceQuery: string | null;
  experienceTitle: string | null;
  experienceIntro: string | null;
  experienceEmoji: string | null;
  publishedOn: string | null;
  contentUpdatedOn: string | null;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string | null;
}

export interface Faq {
  faqId: number;
  siteId: number;
  pageKey: string;
  category: string | null;
  sortOrder: number;
  question: string;
  answer: string;
  schemaText: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string | null;
}

export interface SiteEvent {
  eventId: number;
  siteId: number;
  slug: string;
  name: string;
  shortName: string | null;
  emoji: string | null;
  category: string | null;
  accent: string;
  locationLabel: string | null;
  startDate: string | null;
  endDate: string | null;
  stayCheckIn: string | null;
  stayCheckOut: string | null;
  areaSlug: string;
  venueName: string;
  venueLat: number;
  venueLon: number;
  instagram: string | null;
  officialUrl: string | null;
  schemaType: string;
  organizerName: string | null;
  organizerUrl: string | null;
  performers: string | null;
  title: string;
  blurb: string | null;
  intro: string | null;
  schemaDescription: string | null;
  body: string;
  metaTitle: string | null;
  metaDescription: string | null;
  socialTitle: string | null;
  socialDescription: string | null;
  keywords: string | null;
  sortOrder: number;
  contentUpdatedOn: string | null;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string | null;
}

export const EVENT_SCHEMA_TYPES = [
  { value: "Event", label: "Event (general)" },
  { value: "SportsEvent", label: "Sports event" },
  { value: "MusicEvent", label: "Music event" },
  { value: "Festival", label: "Festival" },
  { value: "FoodEvent", label: "Food event" },
];

/** API reply to a save: the site refreshes straight away unless this says why not. */
export type ContentChange = { siteRefreshProblem?: string | null };

export const onSite = (r: ContentChange) =>
  r.siteRefreshProblem ? ` The site will show it within the hour (${r.siteRefreshProblem}).` : " The site shows it now.";

/** Areas a guide's "places to stay" row can use (the site's accommodation areas). */
export const STAY_AREAS = [
  { value: "", label: "Whole coast (best rated)" },
  { value: "noosa", label: "Noosa" },
  { value: "coolum-peregian", label: "Coolum & Peregian" },
  { value: "maroochydore-mooloolaba", label: "Maroochydore & Mooloolaba" },
  { value: "caloundra", label: "Caloundra" },
  { value: "hinterland", label: "Hinterland" },
];

export const MARKDOWN_HELP = `## Heading {#id | 💦 Jump bar label}
### Orange item title     #### Smaller heading
Paragraph text with **bold**, *italic* and [a link](/guides/waterfalls).
- bullet          1. numbered
| table | header |
|---|---|
| cell | cell |
[Button text →](/destinations/hinterland)   ← a line that's only a link
:::card … :::     white box
:::grid … :::     boxes side by side (each ### or :::card starts one)
:::tip 🎯 Title … :::     highlighted call-out
:::note … :::     soft box
:::facts           key-detail tiles, one per line:
📅 | When | 12 September 2027
🏊 | Swim | 1.9km | Mooloolaba harbour   ← 4th part = big-number tile
:::
:::experiences tag=transfer q=airport count=6
:::
:::widget carhire
:::`;

/** White-label settings for a site (sql/035): GET /api/admin/sites/{siteId}/config. */
export interface SiteBranding {
  siteId: number;
  siteName: string;
  domain: string;
  isActive: boolean;
  brandName: string | null;
  logoPrefix: string | null;
  logoHighlight: string | null;
  logoSuffix: string | null;
  regionName: string | null;
  stateName: string | null;
  baseUrl: string | null;
  tagline: string | null;
  primaryColor: string | null;
  primaryDark: string | null;
  primaryTint: string | null;
  highlightPlaces: string | null;
  broadPlaces: string | null;
  agodaCityIds: string | null;
  contactEmail: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface SiteAreaConfig {
  siteId: number;
  slug: string;
  name: string;
  sortOrder: number;
  emoji: string | null;
  color: string | null;
  towns: string | null;
  minLat: number | null;
  minLon: number | null;
  maxLat: number | null;
  maxLon: number | null;
}

export type SiteConfig = { site: SiteBranding; areas: SiteAreaConfig[]; destinations: SiteDestination[]; homeRows: HomeRow[] };

/** A row on the home page (Content.HomeRow): what it says and what fills it. */
export interface HomeRow {
  homeRowId: number;
  siteId: number;
  sortOrder: number;
  isActive: boolean;
  kind: "deals" | "stays" | "experiences";
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  moreLabel: string | null;
  /** null = the site's brand colour */
  color: string | null;
  background: string | null;
  areaSlug: string | null;
  pinCategory: string | null;
  searchText: string | null;
  minStars: number | null;
  minRating: number | null;
  maxPrice: number | null;
  sortBy: string;
  updatedAt: string;
  updatedBy: string | null;
}

/** Text fields of a destination page; list fields hold one entry per line, parts separated by |. */
export const DESTINATION_TEXT = [
  "menuText", "menuLinks", "linkTitle", "crumbName", "cardText", "cardImage", "cardImageAlt", "hubTagline", "hubText", "hubSuburbs",
  "intro", "highlights", "areasCovered", "heading", "subHeading", "body", "images", "tips", "suitedFor", "guides", "ratings",
  "stayText", "stayMetaTitle", "stayMetaDescription", "searchTerm", "metaTitle", "metaDescription", "keywords", "ogImage",
] as const;
export type DestinationField = (typeof DESTINATION_TEXT)[number];

/** A destination page (Content.Destination): one per area, using the area's name, emoji and colour. */
export type SiteDestination = Record<DestinationField, string | null> & {
  siteId: number;
  slug: string;
  isActive: boolean;
  latitude: number | null;
  longitude: number | null;
  contentUpdatedOn: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

/** A page text: value null = the shared default, "" = shows nothing. */
export interface SiteText {
  textKey: string;
  groupName: string;
  label: string;
  help: string | null;
  kind: "line" | "text" | "md" | "list";
  defaultValue: string | null;
  value: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** A site's areas as select options (guide and event "places to stay" rows); falls back to none if unavailable. */
export async function siteAreaOptions(siteId: number): Promise<{ value: string; label: string }[]> {
  const { api } = await import("./api");
  try {
    const c = await api<SiteConfig>(`/api/admin/sites/${siteId}/config`);
    return c.areas.map((a) => ({ value: a.slug, label: a.name }));
  } catch {
    return STAY_AREAS.filter((a) => a.value);
  }
}
