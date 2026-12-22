import { notFound } from "next/navigation";

import { GuestMessageForm } from "@/components/forms/guest-message-form";
import { RsvpForm } from "@/components/forms/rsvp-form";
import {
  DressCodeSection,
  EventsSection,
  ExperienceSection,
  GallerySection,
  HeroSection,
  RegistrySection,
  ScheduleSection,
  StorySection,
  TidbitsSection,
  VideoSection,
} from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { Card } from "@/components/ui/card";
import { devHarnessEnabled } from "@/lib/dev-harness";
import { templateRegistry } from "@/lib/template-registry";
import { demoSiteSnapshot } from "@/server/services/demo-site";
import type { SiteSnapshot } from "@/types";

// Every guest page under every template, on demo content.
//
//   home        the full home page, with the couple's own hero photo
//   home-video  the same, with their hero video
//   home-plain  the same, before they have uploaded a hero photo
//   sparse      a couple who has only just started: names, a date, one event
//   long        long names and a long place, the case that breaks headlines
export const dynamic = "force-static";
export const dynamicParams = false;

const VIEWS = [
  "home",
  "home-video",
  "home-plain",
  "sparse",
  "long",
  "story",
  "events",
  "schedule",
  "experience",
  "gallery",
  "registry",
  "rsvp",
  "wishes",
] as const;
type View = (typeof VIEWS)[number];

export function generateStaticParams() {
  if (!devHarnessEnabled()) return [];
  return templateRegistry.flatMap((template) =>
    VIEWS.map((view) => ({ templateKey: template.key, view })),
  );
}

function snapshotFor(templateKey: string, view: View): SiteSnapshot | null {
  const template = templateRegistry.find((entry) => entry.key === templateKey);
  if (!template) return null;
  const base = demoSiteSnapshot as unknown as SiteSnapshot;
  const site = { ...base.site, heroVideoUrl: view === "home-video" ? base.site.heroVideoUrl : null };
  if (view === "home-plain" || view === "sparse") site.heroImageUrl = null;
  if (view === "long") {
    site.coupleNames = "Venkatasubramanian & Alexandrina";
    site.headline = "Venkatasubramanian weds Alexandrina";
    site.locationSummary = "Thiruvananthapuram, Kerala, India";
  }
  const theme = { ...base.theme, ...template.themeDefaults, templateKey: template.key };
  if (view !== "sparse") return { ...base, site, theme };
  return {
    ...base,
    site: { ...site, subtitle: null, tagline: null },
    theme,
    storyMilestones: [],
    events: base.events.slice(3, 4).map((event) => ({ ...event, imageUrl: null })),
    scheduleItems: [],
    tidbits: [],
    dressCodeGuides: [],
    travelGuideItems: [],
    faqItems: [],
    mediaAssets: [],
    embeddedVideos: [],
    registryLinks: [],
  } as SiteSnapshot;
}

function ViewBody({ snapshot, view }: { snapshot: SiteSnapshot; view: View }) {
  const slug = snapshot.site.slug;
  switch (view) {
    case "story":
      return <StorySection milestones={snapshot.storyMilestones} />;
    case "events":
      return <EventsSection events={snapshot.events} slug={slug} />;
    case "schedule":
      return <ScheduleSection items={snapshot.scheduleItems} />;
    case "experience":
      return (
        <>
          <ExperienceSection items={snapshot.travelGuideItems} faqItems={snapshot.faqItems} />
          <TidbitsSection items={snapshot.tidbits} />
          <DressCodeSection guides={snapshot.dressCodeGuides} />
        </>
      );
    case "gallery":
      return (
        <>
          <GallerySection assets={snapshot.mediaAssets} />
          <VideoSection videos={snapshot.embeddedVideos} />
        </>
      );
    case "registry":
      return <RegistrySection links={snapshot.registryLinks} />;
    case "rsvp":
      return (
        <section className="section-shell mt-16">
          <Card>
            <RsvpForm
              slug={slug}
              isOpen
              partnerOneName="Kamesh"
              partnerTwoName="Monisha"
              events={snapshot.events.map(({ id, title, dayLabel }) => ({ id, title, dayLabel }))}
            />
          </Card>
        </section>
      );
    case "wishes":
      return (
        <section className="section-shell mt-16">
          <Card>
            <GuestMessageForm slug={slug} isOpen />
          </Card>
        </section>
      );
    default:
      return (
        <main>
          <HeroSection snapshot={snapshot} />
          <StorySection milestones={snapshot.storyMilestones} slug={slug} condensed />
          <EventsSection events={snapshot.events} slug={slug} condensed />
          <ScheduleSection items={snapshot.scheduleItems} />
          <TidbitsSection items={snapshot.tidbits} />
          <DressCodeSection guides={snapshot.dressCodeGuides} />
          <ExperienceSection items={snapshot.travelGuideItems} faqItems={snapshot.faqItems} />
          <GallerySection assets={snapshot.mediaAssets} slug={slug} condensed />
          <VideoSection videos={snapshot.embeddedVideos} />
          <RegistrySection links={snapshot.registryLinks} condensed />
        </main>
      );
  }
}

export default async function TemplateViewPage({
  params,
}: {
  params: Promise<{ templateKey: string; view: string }>;
}) {
  if (!devHarnessEnabled()) notFound();
  const { templateKey, view: rawView } = await params;
  const view = VIEWS.find((entry) => entry === rawView);
  const snapshot = view ? snapshotFor(templateKey, view) : null;
  if (!view || !snapshot) notFound();
  return (
    <SiteShell snapshot={snapshot} activeHref={`/${snapshot.site.slug}${view.startsWith("home") ? "" : `/${view}`}`}>
      <ViewBody snapshot={snapshot} view={view} />
    </SiteShell>
  );
}
