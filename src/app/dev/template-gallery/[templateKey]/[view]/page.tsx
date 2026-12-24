import { notFound } from "next/navigation";

import { GuestMessageForm } from "@/components/forms/guest-message-form";
import { RsvpForm } from "@/components/forms/rsvp-form";
import {
  DressCodeSection,
  EventsSection,
  GallerySection,
  PageTitle,
  QuestionsSection,
  RegistrySection,
  ReplyPage,
  ScheduleSection,
  StorySection,
  TravelSection,
  VideoSection,
} from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { WeddingHome } from "@/components/public/wedding-home";
import { devHarnessEnabled } from "@/lib/dev-harness";
import { rsvpEvents } from "@/lib/rsvp-events";
import { findTemplateByKey, templateRegistry } from "@/lib/template-registry";
import { suiteFor } from "@/lib/wedding-suite";
import { demoSiteSnapshot } from "@/server/services/demo-site";
import type { SiteSnapshot } from "@/types";

// Every guest page under every template, on demo content.
//
//   home        the full home page, with the couple's own hero photo
//   home-video  the same, with their hero video
//   home-portrait  the same, with a photo taken upright
//   home-plain  the same, before they have uploaded a hero photo
//   sparse      a couple who has only just started: names, a date, one event
//   long        long names and a long place, the case that breaks headlines
export const dynamic = "force-static";
export const dynamicParams = false;

const VIEWS = [
  "home",
  "home-video",
  "home-portrait",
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

// Every one of these is the home page, so the shell has to be told it is.
const HOME_VIEWS: readonly View[] = ["home", "home-video", "home-portrait", "home-plain", "sparse", "long"];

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
  // The couple's sample picture, cropped upright.
  if (view === "home-portrait") site.heroImageUrl = "/demo/hero-portrait.webp";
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
      return (
        <>
          <PageTitle title="Our story" />
          <StorySection milestones={snapshot.storyMilestones} />
        </>
      );
    case "events":
      return (
        <>
          <PageTitle title="The celebrations" />
          <EventsSection events={snapshot.events} slug={slug} suite={suiteFor(snapshot)} layout={findTemplateByKey(snapshot.theme.templateKey).body.festivities} />
        </>
      );
    case "schedule":
      return (
        <>
          <PageTitle title="Schedule" />
          <ScheduleSection items={snapshot.scheduleItems} />
        </>
      );
    case "experience":
      return (
        <>
          <PageTitle title="Getting here and staying" />
          <TravelSection items={snapshot.travelGuideItems} />
          <QuestionsSection faqItems={snapshot.faqItems} tidbits={snapshot.tidbits} title="Questions" />
          <DressCodeSection guides={snapshot.dressCodeGuides} title="What to wear" />
        </>
      );
    case "gallery":
      return (
        <>
          <PageTitle title="Photographs" />
          <GallerySection assets={snapshot.mediaAssets} />
          <VideoSection videos={snapshot.embeddedVideos} title="Films" />
        </>
      );
    case "registry":
      return (
        <>
          <PageTitle title="Gifts" />
          <RegistrySection links={snapshot.registryLinks} />
        </>
      );
    case "rsvp":
      return (
        <ReplyPage snapshot={snapshot}>
          <RsvpForm
            slug={slug}
            isOpen
            partnerOneName="Kamesh"
            partnerTwoName="Monisha"
            events={rsvpEvents(snapshot.events)}
          />
        </ReplyPage>
      );
    case "wishes":
      return (
        <>
          <PageTitle title="Wishes">A few words for us, now or after the day.</PageTitle>
          <section className="ws-section">
            <div className="ws-wrap">
              <GuestMessageForm slug={slug} isOpen />
            </div>
          </section>
        </>
      );
    default:
      return <WeddingHome snapshot={snapshot} />;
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
    <SiteShell snapshot={snapshot} activeHref={`/${snapshot.site.slug}${HOME_VIEWS.includes(view) ? "" : `/${view}`}`}>
      <ViewBody snapshot={snapshot} view={view} />
    </SiteShell>
  );
}
