/** Pin categories, labelled as the public sites show them (SunshineCoast.Travel lib/hotels.ts PINS). */
export const PIN_LABELS: Record<string, { label: string; emoji: string; help: string }> = {
  recommended: { label: "Our pick", emoji: "⭐", help: "Shown first in Recommended and on the destination pages." },
  family: { label: "Family pick", emoji: "👨‍👩‍👧", help: "Badged as great for families." },
  couples: { label: "Couples pick", emoji: "💛", help: "Badged as great for couples." },
  promoted: { label: "Promoted", emoji: "📣", help: "Paid placement (better deal or higher commission): shown first in every accommodation list, shaded and labelled \"Promoted\"." },
};

/** The hotel's page on a site. Same slug rule as the site's hotelSlug(); a wrong slug redirects there anyway. */
export function hotelUrl(domain: string, hotelId: number, name: string): string {
  const slug = name
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 80).replace(/-+$/, "");
  return `https://${domain}/accommodation/${slug ? `${slug}-${hotelId}` : hotelId}`;
}

/** Agoda's photo links are http; their hosts serve the same files over https. */
export function photo(url: string | null): string | null {
  return url ? url.replace(/^http:\/\//, "https://") : null;
}
