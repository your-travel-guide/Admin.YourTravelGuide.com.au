"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Feeds & jobs", icon: "⟳" },
  { href: "/jobs", label: "Run history", icon: "☰" },
  { href: "/work-items", label: "Work items", icon: "✓", badge: true },
  { href: "/pins", label: "Hotel pins", icon: "★" },
  { href: "/accommodation", label: "Accommodation", icon: "⌂" },
  { href: "/viator", label: "Viator", icon: "◎" },
  { href: "/guides", label: "Guides", icon: "❡" },
  { href: "/events", label: "Events", icon: "◷" },
  { href: "/home-page", label: "Home page", icon: "▤" },
  { href: "/destinations", label: "Destinations", icon: "⚑" },
  { href: "/page-text", label: "Page text", icon: "¶" },
  { href: "/site-settings", label: "Site settings", icon: "◐" },
  { href: "/faqs", label: "FAQs", icon: "?" },
  { href: "/users", label: "Users", icon: "◉" },
  { href: "/activity", label: "Activity log", icon: "≡" },
  { href: "/account", label: "My account", icon: "⚙" },
];

/** openItems: open + in-progress work items, shown as a badge (nothing when 0). */
export function Nav({ openItems = 0 }: { openItems?: number }) {
  const path = usePathname();
  return (
    <nav className="nav">
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path === l.href || path.startsWith(`${l.href}/`);
        return (
          <Link key={l.href} href={l.href} className={`nav-link ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
            <span className="nav-icon" aria-hidden="true">{l.icon}</span>
            {l.label}
            {"soon" in l && l.soon ? <span className="nav-soon">Soon</span> : null}
            {"badge" in l && l.badge && openItems > 0 && (
              <span className="nav-badge" aria-label={`${openItems} open`}>
                {openItems}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
