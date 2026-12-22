import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { when } from "@/lib/format";
import { SiteTag } from "@/components/SiteTag";
import type { HomeRow, SiteAreaConfig, SiteConfig } from "@/lib/content";
import { deleteHomeRow, saveHomeRow } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Home page" };

const KINDS: Record<HomeRow["kind"], string> = {
  deals: "Best deals (discounts, then promoted and our picks)",
  stays: "Places to stay",
  experiences: "Top experiences",
};
const PINS: Record<string, string> = { recommended: "Our picks", family: "Family picks", couples: "Couples picks" };
const SORTS: Record<string, string> = {
  Recommended: "Recommended, a new mix on each visit",
  ReviewScore: "Best guest rating first",
  PriceAsc: "Lowest price first",
};

/** The rows on the chosen site's home page: which show, in what order, and what fills each one. */
export default async function HomePageRows() {
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const { site: brand, areas, homeRows } = await api<SiteConfig>(`/api/admin/sites/${site.siteId}/config`);
  const next = Math.max(0, ...homeRows.map((r) => r.sortOrder)) + 10;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Home page</h1>
          <p className="muted">
            The rows on {site.domain}&apos;s home page, lowest order first. Each shows four, and a row with nothing to show is left
            out. The destination cards and guides below them are always there; their wording is in <Link href="/page-text">Page text</Link>.
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      {homeRows.map((r) => (
        <details className="panel" key={r.homeRowId} style={{ borderLeft: `4px solid ${r.color ?? brand.primaryColor ?? "#ccc"}` }}>
          <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 17 }}>
            {r.sortOrder}. {r.title.replace(/\*/g, "")}{" "}
            <span className="muted small">
              ({[r.isActive ? "shown" : "hidden", filledBy(r, areas)].join(" · ")})
            </span>
          </summary>
          <RowForm siteId={site.siteId} row={r} areas={areas} />
          <ActionForm action={deleteHomeRow} confirm={`Delete the row “${r.title.replace(/\*/g, "")}”? To keep it for later, untick “Show this row” instead.`} inline>
            <input type="hidden" name="siteId" value={site.siteId} />
            <input type="hidden" name="homeRowId" value={r.homeRowId} />
            <Submit variant="danger" pending="Deleting…">Delete</Submit>
          </ActionForm>
          <p className="small muted">Updated {when(r.updatedAt)}{r.updatedBy ? ` by ${r.updatedBy}` : ""}</p>
        </details>
      ))}

      <section className="panel">
        <h2>Add a row</h2>
        <RowForm siteId={site.siteId} row={null} areas={areas} sortOrder={next} />
      </section>
    </>
  );
}

/** "places to stay, Bondi & Eastern Beaches, “bondi”, rated 8+" */
function filledBy(r: HomeRow, areas: SiteAreaConfig[]): string {
  return [
    r.kind === "deals" ? "deals" : r.kind === "stays" ? "places to stay" : "experiences",
    r.areaSlug && (areas.find((a) => a.slug === r.areaSlug)?.name ?? r.areaSlug),
    r.pinCategory && PINS[r.pinCategory].toLowerCase(),
    r.searchText && `“${r.searchText}”`,
    r.minRating && `rated ${r.minRating}+`,
    r.minStars && `${r.minStars}+ stars`,
    r.maxPrice && `up to $${r.maxPrice}`,
  ].filter(Boolean).join(", ");
}

function RowForm({ siteId, row: r, areas, sortOrder }: { siteId: number; row: HomeRow | null; areas: SiteAreaConfig[]; sortOrder?: number }) {
  return (
    <ActionForm action={saveHomeRow} resetOnSuccess={!r}>
      <input type="hidden" name="siteId" value={siteId} />
      {r && <input type="hidden" name="homeRowId" value={r.homeRowId} />}
      <div className="form-grid">
        <label className="field">
          <span>Shows</span>
          <select name="kind" defaultValue={r?.kind ?? "stays"}>
            {Object.entries(KINDS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Order (lowest first)</span>
          <input name="sortOrder" type="number" defaultValue={r?.sortOrder ?? sortOrder ?? 10} required />
        </label>
        <label className="check">
          <input type="checkbox" name="isActive" defaultChecked={r?.isActive ?? true} /> Show this row
        </label>
      </div>

      <h3>Wording and colours</h3>
      <div className="form-grid">
        <label className="field">
          <span>Title (put *stars* round the coloured part)</span>
          <input name="title" defaultValue={r?.title ?? ""} required maxLength={200} placeholder="Places to Stay in *Broadbeach*" />
        </label>
        <label className="field">
          <span>Small heading above it</span>
          <input name="eyebrow" defaultValue={r?.eyebrow ?? ""} maxLength={100} />
        </label>
        <label className="field">
          <span>Link text (goes to the full list)</span>
          <input name="moreLabel" defaultValue={r?.moreLabel ?? ""} maxLength={100} />
        </label>
        <label className="field form-grid-wide">
          <span>Intro under the title</span>
          <input name="subtitle" defaultValue={r?.subtitle ?? ""} maxLength={400} />
        </label>
        <label className="field">
          <span>Colour</span>
          <input name="color" type="color" defaultValue={r?.color ?? "#0284c7"} />
        </label>
        <label className="check">
          <input type="checkbox" name="brandColor" defaultChecked={r ? r.color === null : true} /> Use the site&apos;s brand colour instead
        </label>
        <label className="field">
          <span>Background</span>
          <input name="background" type="color" defaultValue={r?.background ?? "#ffffff"} />
        </label>
      </div>

      <h3>What fills it</h3>
      <div className="form-grid">
        <label className="field">
          <span>Area</span>
          <select name="areaSlug" defaultValue={r?.areaSlug ?? ""}>
            <option value="">Everywhere on the site</option>
            {areas.filter((a) => a.minLat !== null).map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Must mention (stays and deals)</span>
          <input name="searchText" defaultValue={r?.searchText ?? ""} maxLength={80} placeholder="bondi" />
          <small className="muted">Words in the name, address, description or facilities. Narrows an area to one suburb.</small>
        </label>
        <label className="field">
          <span>Guest rating (stays and deals)</span>
          <select name="minRating" defaultValue={r?.minRating ?? ""}>
            <option value="">Any</option>
            {[7, 8, 9].map((n) => <option key={n} value={n}>{n}+ out of 10</option>)}
          </select>
        </label>
        <label className="field">
          <span>Stars (stays and deals)</span>
          <select name="minStars" defaultValue={r?.minStars ?? ""}>
            <option value="">Any</option>
            {[3, 4, 5].map((n) => <option key={n} value={n}>{n === 5 ? "5 stars" : `${n} stars or more`}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Price a night (stays and deals)</span>
          <select name="maxPrice" defaultValue={r?.maxPrice ?? ""}>
            <option value="">Any</option>
            {[150, 250, 400].map((n) => <option key={n} value={n}>Up to ${n}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Only pinned hotels (stays)</span>
          <select name="pinCategory" defaultValue={r?.pinCategory ?? ""}>
            <option value="">No, any hotel</option>
            {Object.entries(PINS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Which first (stays)</span>
          <select name="sortBy" defaultValue={r?.sortBy ?? "Recommended"}>
            {Object.entries(SORTS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </div>
      <Submit pending="Saving…">{r ? "Save row" : "Add row"}</Submit>
    </ActionForm>
  );
}
