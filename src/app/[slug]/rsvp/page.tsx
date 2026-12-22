import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RsvpForm } from "@/components/forms/rsvp-form";
import { JsonLd } from "@/components/json-ld";
import { PageTitle } from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { rsvpEvents } from "@/lib/rsvp-events";
import { visibleSections } from "@/lib/wedding-sections";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return {};
  return {
    title: `RSVP to ${snapshot.site.coupleNames}'s Wedding | ToNewBeginning`,
    description: `RSVP to ${snapshot.site.coupleNames}'s wedding celebrations. Confirm attendance for individual events, share meal preferences, and leave travel or accessibility notes.`,
    alternates: { canonical: `/${slug}/rsvp` },
  };
}

export default async function RsvpPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) notFound();
  const show = visibleSections(snapshot);

  // The snapshot stores the combined "A & B" string; split it so the RSVP form
  // can label the "whose guest" options with each partner's own name. A site
  // with a single brand name is simply not asked that question.
  const [partnerOneRaw, partnerTwoRaw] = snapshot.site.coupleNames.split(" & ");
  const partnerOneName = partnerOneRaw?.trim() || snapshot.site.brandName;
  const partnerTwoName = partnerTwoRaw?.trim() || "";

  const base = `https://wed.tonewbeginning.com`;
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: base },
      { "@type": "ListItem", position: 2, name: snapshot.site.coupleNames, item: `${base}/${slug}` },
      { "@type": "ListItem", position: 3, name: "RSVP", item: `${base}/${slug}/rsvp` },
    ],
  };

  return (
    <>
    <JsonLd data={breadcrumbSchema} />
    <SiteShell snapshot={snapshot} activeHref={`/${slug}/rsvp`}>
      <PageTitle title="Will you join us?" />
      <section className="ws-section">
        <div className="ws-wrap">
          <RsvpForm
            slug={slug}
            isOpen={show.rsvp}
            partnerOneName={partnerOneName}
            partnerTwoName={partnerTwoName}
            events={show.events ? rsvpEvents(snapshot.events) : []}
          />
        </div>
      </section>
    </SiteShell>
    </>
  );
}
