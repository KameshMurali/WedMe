import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";

import { hasOwnHeroMedia, HeroSection } from "@/components/public/hero";
import { ShapeMark } from "@/components/public/hero-shapes";
import { InvitationCover } from "@/components/public/invitation-cover";
import {
  DressCodeSection,
  EventsSection,
  GallerySection,
  QuestionsSection,
  RegistrySection,
  ScheduleSection,
  StorySection,
  TravelSection,
  VideoSection,
  WelcomeSection,
} from "@/components/public/sections";
import { findTemplateByKey } from "@/lib/template-registry";
import { initialsOf, splitNames } from "@/lib/wedding-format";
import { visibleSections } from "@/lib/wedding-sections";
import type { SiteSnapshot } from "@/types";

/**
 * The wedding home page, once, for every place that shows it: the couple's own
 * site, a design's page, the dashboard preview and the review wall. They used to
 * be four hand-kept lists, and they had drifted apart.
 *
 * The order is the order a guest asks in: who and when, what is happening, then
 * the couple, then the practical things, then the reply.
 */
export function WeddingHome({ snapshot, cover = false }: { snapshot: SiteSnapshot; cover?: boolean }) {
  const show = visibleSections(snapshot);
  const { site } = snapshot;
  const { hero } = findTemplateByKey(snapshot.theme.templateKey);
  const names = splitNames(site);
  // A headline that is a sentence rather than the two names.
  const sentence =
    !names.headlineUsed && site.headline && site.headline.trim() !== site.coupleNames ? site.headline.trim() : null;

  return (
    <>
      {cover ? (
        <InvitationCover
          slug={site.slug}
          initials={initialsOf(site.coupleNames)}
          mark={<ShapeMark shape={hero.shape} />}
        />
      ) : null}
      <HeroSection snapshot={snapshot} />
      <WelcomeSection snapshot={snapshot} headline={sentence} />
      {show.events ? <EventsSection events={snapshot.events} slug={site.slug} title="The celebrations" /> : null}
      {show.schedule && !show.events ? <ScheduleSection items={snapshot.scheduleItems} title="The day" /> : null}
      {show.story ? (
        <StorySection milestones={snapshot.storyMilestones} slug={site.slug} condensed title="Our story" />
      ) : null}
      {show.dress ? <DressCodeSection guides={snapshot.dressCodeGuides} title="What to wear" /> : null}
      {show.travel ? <TravelSection items={snapshot.travelGuideItems} title="Getting here and staying" /> : null}
      {show.questions || show.tidbits ? (
        <QuestionsSection
          faqItems={show.questions ? snapshot.faqItems : []}
          tidbits={show.tidbits ? snapshot.tidbits : []}
          title="Questions"
        />
      ) : null}
      {show.photos ? (
        <GallerySection assets={snapshot.mediaAssets} slug={site.slug} condensed title="Photographs" />
      ) : null}
      {show.films ? <VideoSection videos={snapshot.embeddedVideos} title="Films" /> : null}
      {show.gifts ? <RegistrySection links={snapshot.registryLinks} title="Gifts" /> : null}
      {show.rsvp ? (
        <section className="ws-reply">
          <div className="ws-wrap">
            <h2>Will you join us?</h2>
            <Link href={`/${site.slug}/rsvp` as Route} className="ws-btn">
              RSVP
            </Link>
          </div>
        </section>
      ) : null}
      {/* Once the couple's own picture has the opening, the design's photograph
          closes the page instead of being lost. */}
      {hasOwnHeroMedia(snapshot) ? (
        <div className="ws-closing" aria-hidden="true">
          <Image
            src={`/templates/hero/${findTemplateByKey(snapshot.theme.templateKey).key}.webp`}
            alt=""
            fill
            sizes="100vw"
            className="ws-cover-fit"
            style={{ objectPosition: hero.focus }}
          />
        </div>
      ) : null}
    </>
  );
}
