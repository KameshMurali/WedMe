import type { Metadata } from "next";

import { JsonLd } from "@/components/json-ld";
import { NothingYet, PageTitle, StorySection } from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { visibleSections } from "@/lib/wedding-sections";
import { leaveMissingSite } from "@/server/services/site-access";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return {};
  return {
    title: `${snapshot.site.coupleNames}'s Love Story | ToNewBeginning`,
    description: `Follow the love story of ${snapshot.site.coupleNames}, from how they met to their wedding day. Milestones, memories, and the moments that brought them together.`,
    alternates: { canonical: `/${slug}/story` },
  };
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return leaveMissingSite(slug);
  const show = visibleSections(snapshot);

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://wed.tonewbeginning.com" },
      { "@type": "ListItem", position: 2, name: snapshot.site.coupleNames, item: `https://wed.tonewbeginning.com/${slug}` },
      { "@type": "ListItem", position: 3, name: "Love Story", item: `https://wed.tonewbeginning.com/${slug}/story` },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      <SiteShell snapshot={snapshot} activeHref={`/${slug}/story`}>
        <PageTitle title="Our story" />
        {show.story ? <StorySection milestones={snapshot.storyMilestones} /> : <NothingYet slug={slug} />}
      </SiteShell>
    </>
  );
}
