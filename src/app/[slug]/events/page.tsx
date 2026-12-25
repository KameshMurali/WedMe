import type { Metadata } from "next";

import { JsonLd } from "@/components/json-ld";
import { EventsSection, NothingYet, PageTitle } from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { findTemplateByKey } from "@/lib/template-registry";
import { visibleSections } from "@/lib/wedding-sections";
import { suiteFor } from "@/lib/wedding-suite";
import { leaveMissingSite } from "@/server/services/site-access";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return {};
  return {
    title: `${snapshot.site.coupleNames}'s Wedding Events | ToNewBeginning`,
    description: `Event details, venues, dates, and dress codes for ${snapshot.site.coupleNames}'s wedding celebration. RSVP to individual ceremonies.`,
    alternates: { canonical: `/${slug}/events` },
  };
}

export default async function EventsPage({ params }: { params: Promise<{ slug: string }> }) {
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
      { "@type": "ListItem", position: 3, name: "Wedding Events", item: `${base}/${slug}/events` },
    ],
  };

  // Search engines are told about the open celebrations only. A family-only
  // evening and its address are not something to hand to a search result.
  const openEvents = show.events ? snapshot.events.filter((event) => event.audience === "ALL_GUESTS") : [];
  const eventSchemas = openEvents.map((event) => ({
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${snapshot.site.coupleNames}'s ${event.title}`,
    // No zone suffix: the couple gave a clock time, not a time zone.
    startDate: event.startDateTime.slice(0, 19),
    endDate: event.endDateTime.slice(0, 19),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: event.locationName
      ? {
          "@type": "Place",
          name: event.locationName,
          address: event.fullAddress ?? event.locationName,
        }
      : undefined,
    organizer: {
      "@type": "Person",
      name: snapshot.site.coupleNames,
    },
    url: `${base}/${slug}/events`,
  }));

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      {eventSchemas.map((schema, i) => (
        <JsonLd key={i} data={schema} />
      ))}
      <SiteShell snapshot={snapshot} activeHref={`/${slug}/events`}>
        <PageTitle title="The celebrations" />
        {show.events ? <EventsSection events={snapshot.events} slug={slug} suite={suiteFor(snapshot)} layout={findTemplateByKey(snapshot.theme.templateKey).body.festivities} /> : <NothingYet slug={slug} />}
      </SiteShell>
    </>
  );
}
