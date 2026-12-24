import type { Metadata } from "next";

import { JsonLd } from "@/components/json-ld";
import { GallerySection, NothingYet, PageTitle, VideoSection } from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { visibleSections } from "@/lib/wedding-sections";
import { leaveMissingSite } from "@/server/services/site-access";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return {};
  return {
    title: `${snapshot.site.coupleNames}'s Wedding Gallery | ToNewBeginning`,
    description: `Photos and videos from ${snapshot.site.coupleNames}'s wedding celebration: ceremony highlights, candid moments, and memories shared by the couple and guests.`,
    alternates: { canonical: `/${slug}/gallery` },
  };
}

export default async function GalleryPage({ params }: { params: Promise<{ slug: string }> }) {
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
      { "@type": "ListItem", position: 3, name: "Gallery", item: `${base}/${slug}/gallery` },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      <SiteShell snapshot={snapshot} activeHref={`/${slug}/gallery`}>
        <PageTitle title="Photographs" />
        {show.photos ? <GallerySection assets={snapshot.mediaAssets} /> : null}
        {show.films ? (
          <VideoSection videos={snapshot.embeddedVideos} title={show.photos ? "Films" : undefined} />
        ) : null}
        {show.photos || show.films ? null : <NothingYet slug={slug} />}
      </SiteShell>
    </>
  );
}
