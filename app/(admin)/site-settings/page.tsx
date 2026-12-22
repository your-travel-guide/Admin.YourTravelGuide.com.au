import type { Metadata } from "next";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { when } from "@/lib/format";
import { SiteTag } from "@/components/SiteTag";
import type { SiteAreaConfig, SiteConfig } from "@/lib/content";
import { deleteSiteArea, saveSiteArea, saveSiteBranding } from "@/app/actions";
import { ActionForm, Submit } from "@/components/ActionForm";

export const metadata: Metadata = { title: "Site settings" };

/** White label: the chosen site's brand (name, logo, colours, highlighted places, Agoda cities) and destination areas. */
export default async function SiteSettingsPage() {
  const { site, sites } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const { site: b, areas } = await api<SiteConfig>(`/api/admin/sites/${site.siteId}/config`);
  const nextOrder = (areas.at(-1)?.sortOrder ?? 0) + 1;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Site settings</h1>
          <p className="muted">
            Brand, colours and destination areas for {b.siteName}. The site reads these from the API (cached 12 hours; a save here
            refreshes it straight away).
            {b.updatedAt && ` Updated ${when(b.updatedAt)}${b.updatedBy ? ` by ${b.updatedBy}` : ""}.`}
          </p>
        </div>
        <SiteTag site={sites.find((s) => s.siteId === site.siteId) ?? site} />
      </header>

      <ActionForm action={saveSiteBranding}>
        <input type="hidden" name="siteId" value={b.siteId} />
        <section className="panel">
          <h2>Brand</h2>
          <div className="form-grid">
            <label className="field">
              <span>Brand name</span>
              <input name="brandName" defaultValue={b.brandName ?? ""} required maxLength={100} placeholder="Broadbeach Travel" />
            </label>
            <label className="field">
              <span>Region</span>
              <input name="regionName" defaultValue={b.regionName ?? ""} required maxLength={100} placeholder="Gold Coast" />
            </label>
            <label className="field">
              <span>State</span>
              <input name="stateName" defaultValue={b.stateName ?? ""} maxLength={100} placeholder="Queensland" />
            </label>
            <label className="field">
              <span>Web address</span>
              <input name="baseUrl" defaultValue={b.baseUrl ?? `https://${b.domain}`} maxLength={200} />
            </label>
            <label className="field">
              <span>Contact email (shown on the contact, privacy and terms pages)</span>
              <input name="contactEmail" type="email" defaultValue={b.contactEmail ?? `info@${b.domain}`} required maxLength={200} />
            </label>
            <label className="field wide">
              <span>Tagline (used in the page title of sites without hand-written wording)</span>
              <input name="tagline" defaultValue={b.tagline ?? ""} maxLength={300} />
            </label>
          </div>
          <h3>Logo</h3>
          <p className="small muted">Three parts: plain text, the part in the brand colour, then plain text again (e.g. broad · beach · .travel).</p>
          <div className="form-grid">
            <label className="field">
              <span>Before</span>
              <input name="logoPrefix" defaultValue={b.logoPrefix ?? ""} maxLength={50} />
            </label>
            <label className="field">
              <span>Coloured part</span>
              <input name="logoHighlight" defaultValue={b.logoHighlight ?? ""} required maxLength={50} />
            </label>
            <label className="field">
              <span>After</span>
              <input name="logoSuffix" defaultValue={b.logoSuffix ?? ""} maxLength={50} />
            </label>
          </div>
          <p style={{ fontSize: 28, fontWeight: 800, margin: "8px 0 0" }}>
            {b.logoPrefix}
            <span style={{ color: b.primaryColor ?? undefined }}>{b.logoHighlight}</span>
            {b.logoSuffix}
          </p>
        </section>

        <section className="panel">
          <h2>Colours</h2>
          <p className="small muted">Buttons, links, highlighted place names and accents across the site use these.</p>
          <div className="form-grid">
            <label className="field">
              <span>Brand colour</span>
              <input name="primaryColor" type="color" defaultValue={b.primaryColor ?? "#f4830f"} />
            </label>
            <label className="field">
              <span>Darker shade (hover, text on light backgrounds)</span>
              <input name="primaryDark" type="color" defaultValue={b.primaryDark ?? "#c2410c"} />
            </label>
            <label className="field">
              <span>Light tint (backgrounds)</span>
              <input name="primaryTint" type="color" defaultValue={b.primaryTint ?? "#fff5eb"} />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>Places and hotels</h2>
          <div className="form-grid">
            <label className="field">
              <span>Place names shown in the brand colour in text (one per line)</span>
              <textarea name="highlightPlaces" rows={12} defaultValue={b.highlightPlaces ?? ""} />
            </label>
            <label className="field">
              <span>Of those, the broad regions (one per line; never picked as &ldquo;the&rdquo; place an experience is in)</span>
              <textarea name="broadPlaces" rows={12} defaultValue={b.broadPlaces ?? ""} />
            </label>
            <label className="field wide">
              <span>Agoda city IDs (comma-separated; the hotels this site shows)</span>
              <input name="agodaCityIds" defaultValue={b.agodaCityIds ?? ""} maxLength={200} placeholder="16611,15717" />
            </label>
          </div>
        </section>
        <Submit pending="Saving…">Save brand</Submit>
      </ActionForm>

      <section className="panel">
        <h2>Destination areas</h2>
        <p className="small muted">
          The areas on the accommodation search, the header menu and experience locations. A hotel belongs to the first area
          whose map bounds contain it. Towns are matched when visitors type in the accommodation search.
        </p>
        {areas.map((a) => <AreaForm key={a.slug} siteId={b.siteId} area={a} />)}
        <h3>Add an area</h3>
        <AreaForm siteId={b.siteId} area={null} sortOrder={nextOrder} />
      </section>
    </>
  );
}

function AreaForm({ siteId, area: a, sortOrder }: { siteId: number; area: SiteAreaConfig | null; sortOrder?: number }) {
  return (
    <div style={{ borderTop: "1px solid #e8e4dc", padding: "14px 0", borderLeft: `4px solid ${a?.color ?? "#ccc"}`, paddingLeft: 12, marginBottom: 6 }}>
      <ActionForm action={saveSiteArea} resetOnSuccess={!a}>
        <input type="hidden" name="siteId" value={siteId} />
        <div className="form-grid">
          <label className="field">
            <span>Slug (in addresses: ?area=…)</span>
            {a ? (
              <>
                <input value={a.slug} readOnly disabled />
                <input type="hidden" name="slug" value={a.slug} />
              </>
            ) : (
              <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="burleigh" />
            )}
          </label>
          <label className="field">
            <span>Name</span>
            <input name="name" defaultValue={a?.name ?? ""} required maxLength={100} />
          </label>
          <label className="field">
            <span>Emoji</span>
            <input name="emoji" defaultValue={a?.emoji ?? ""} maxLength={10} />
          </label>
          <label className="field">
            <span>Colour</span>
            <input name="color" type="color" defaultValue={a?.color ?? "#0891b2"} />
          </label>
          <label className="field">
            <span>Order</span>
            <input name="sortOrder" type="number" defaultValue={a?.sortOrder ?? sortOrder ?? 0} />
          </label>
          <label className="field wide">
            <span>Towns and suburbs (space-separated, lower case)</span>
            <input name="towns" defaultValue={a?.towns ?? ""} maxLength={1000} />
          </label>
          <label className="field">
            <span>Min latitude (south)</span>
            <input name="minLat" type="number" step="0.00001" defaultValue={a?.minLat ?? ""} />
          </label>
          <label className="field">
            <span>Max latitude (north)</span>
            <input name="maxLat" type="number" step="0.00001" defaultValue={a?.maxLat ?? ""} />
          </label>
          <label className="field">
            <span>Min longitude (west)</span>
            <input name="minLon" type="number" step="0.00001" defaultValue={a?.minLon ?? ""} />
          </label>
          <label className="field">
            <span>Max longitude (east)</span>
            <input name="maxLon" type="number" step="0.00001" defaultValue={a?.maxLon ?? ""} />
          </label>
        </div>
        <Submit pending="Saving…">{a ? "Save area" : "Add area"}</Submit>
      </ActionForm>
      {a && (
        <ActionForm action={deleteSiteArea} confirm={`Delete the ${a.name} area?`} inline>
          <input type="hidden" name="siteId" value={siteId} />
          <input type="hidden" name="slug" value={a.slug} />
          <Submit variant="danger" pending="Deleting…">Delete</Submit>
        </ActionForm>
      )}
    </div>
  );
}
