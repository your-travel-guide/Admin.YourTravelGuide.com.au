import type { Metadata } from "next";
import { api } from "@/lib/api";
import { currentSite } from "@/lib/site";
import { SiteTag } from "@/components/SiteTag";
import type { Faq } from "@/lib/content";
import { FaqEditor, NewFaq } from "./FaqEditor";

export const metadata: Metadata = { title: "FAQs" };

export default async function FaqsPage() {
  const { site } = await currentSite();
  if (!site) return <p className="muted">There are no sites in dbo.Sites.</p>;
  const faqs = await api<Faq[]>(`/api/admin/content/faqs?siteId=${site.siteId}&page=faq`);
  const categories = [...new Set(faqs.map((f) => f.category ?? "General"))];

  return (
    <>
      <header className="page-head">
        <div>
          <h1>FAQs</h1>
          <p className="muted">
            The questions on {site.domain}/faq, in groups. Each guide&apos;s own questions are edited on that guide.
          </p>
        </div>
        <SiteTag site={site} />
      </header>

      {categories.map((c) => (
        <section className="panel" key={c}>
          <div className="panel-head">
            <h2>{c}</h2>
          </div>
          {faqs
            .filter((f) => (f.category ?? "General") === c)
            .map((f) => (
              <FaqEditor key={f.faqId} faq={f} categories={categories} />
            ))}
        </section>
      ))}

      <section className="panel">
        <NewFaq siteId={site.siteId} pageKey="faq" categories={categories} />
      </section>
    </>
  );
}
