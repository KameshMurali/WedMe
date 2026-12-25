import type { Metadata } from "next";

import { JsonLd } from "@/components/json-ld";
import {
  DressCodeSection,
  NothingYet,
  PageTitle,
  QuestionsSection,
  TravelSection,
} from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { visibleSections } from "@/lib/wedding-sections";
import { leaveMissingSite } from "@/server/services/site-access";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return {};
  return {
    title: `Guest Experience | ${snapshot.site.coupleNames}'s Wedding`,
    description: `Travel tips, accommodation recommendations, dress code guidance, and FAQs for guests attending ${snapshot.site.coupleNames}'s wedding celebration.`,
    alternates: { canonical: `/${slug}/experience` },
  };
}

export default async function ExperiencePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return leaveMissingSite(slug);
  const show = visibleSections(snapshot);

  const base = `https://wed.tonewbeginning.com`;
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: base },
      { "@type": "ListItem", position: 2, name: snapshot.site.coupleNames, item: `${base}/${slug}` },
      { "@type": "ListItem", position: 3, name: "Guest Experience", item: `${base}/${slug}/experience` },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      <SiteShell snapshot={snapshot} activeHref={`/${slug}/experience`}>
        <PageTitle title="Getting here and staying" />
        {show.travel ? <TravelSection items={snapshot.travelGuideItems} /> : null}
        {show.questions || show.tidbits ? (
          <QuestionsSection
            faqItems={show.questions ? snapshot.faqItems : []}
            tidbits={show.tidbits ? snapshot.tidbits : []}
            title="Questions"
          />
        ) : null}
        {show.dress ? <DressCodeSection guides={snapshot.dressCodeGuides} title="What to wear" /> : null}
        {show.travel || show.questions || show.tidbits || show.dress ? null : <NothingYet slug={slug} />}
      </SiteShell>
    </>
  );
}
