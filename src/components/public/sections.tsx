import type { Route } from "next";
import { Fragment, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarPlus, MapPin, Phone } from "lucide-react";

import { Crest } from "@/components/public/crest";
import { FilmFrame } from "@/components/public/film-frame";
import { Bower, Garland, HangingLamps, Lattice, MoonGate, PaintedArch, Pearls, RiceKolam, RoseWindow, StandingLamps, Swag, Toran } from "@/components/public/garland";
import { LivingPhoto } from "@/components/public/living-photo";
import { PhotoWall } from "@/components/public/photo-wall";
import { StaggerItem } from "@/components/public/motion-primitives";
import { googleCalendarUrl } from "@/lib/calendar";
import { LIVING_SCENES } from "@/lib/template-motion";
import { audienceLabels } from "@/lib/rsvp-events";
import type { FestivityLayout } from "@/lib/template-registry";
import { formatEnumLabel } from "@/lib/utils";
import { directionsUrl, formatClock, formatClockRange, formatFullDay, groupByDay, splitNames } from "@/lib/wedding-format";
import { isBower, suiteFor, type Suite } from "@/lib/wedding-suite";
import type { SiteSnapshot } from "@/types";

export { HeroSection } from "@/components/public/hero";

// The guest-facing sections.
//
// THE COUPLE SPEAK, NOT THE PRODUCT. Headings are the two or three words a
// family would use ("Our story", "What to wear"); there is no sentence under
// them explaining what the section is for. Nothing here says "coming soon": a
// section with nothing in it is simply not drawn (lib/wedding-sections.ts).
//
// ONE PALETTE, AND THE PHOTOGRAPHS. Every section stands on the same paper in the
// same ink, with one metal for hairlines. No section, and no celebration, has a
// colour of its own: the colour on the page is the colour in the pictures. The
// celebrations are set out one of three ways, chosen by the design (`body` in
// the registry); the markup is the same and the stylesheet does the rest.

/** An inner page's title. The home page's h1 is the couple's names. */
export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="ws-page-title">
      <div className="ws-wrap">
        <h1>{title}</h1>
        {children ? <p>{children}</p> : null}
      </div>
    </header>
  );
}

/**
 * The page a guest answers on. A design with its own stationery sets it as the
 * reply card that comes with the invitation: who, when and where at the head of
 * it, and the question under them. The others keep a plain title.
 */
export function ReplyPage({ snapshot, children }: { snapshot: SiteSnapshot; children: React.ReactNode }) {
  const suite = suiteFor(snapshot);
  const title = "Will you join us?";
  if (!suite) {
    return (
      <>
        <PageTitle title={title} />
        <section className="ws-section">
          <div className="ws-wrap">{children}</div>
        </section>
      </>
    );
  }
  const { site } = snapshot;
  const names = splitNames(site);
  return (
    <section className="ws-card-page">
      <div className="ws-wrap">
        <div className="ws-card">
          {suite.kind === "garland" ? <Garland corners={["top-left", "bottom-right"]} /> : null}
          <header>
            {suite.kind === "toran" ? <Toran /> : null}
            {suite.kind === "lamps" ? <HangingLamps /> : null}
            {suite.kind === "fresco" ? <PaintedArch /> : null}
            {suite.kind === "pearls" ? <Pearls /> : null}
            {suite.kind === "tracery" ? <RoseWindow /> : null}
            {suite.kind === "moongate" ? <MoonGate /> : null}
            {suite.kind === "lattice" ? <Lattice /> : null}
            {isBower(suite) ? <Bower /> : null}
            {suite.kind === "kolam" ? <Swag /> : null}
            <Crest suite={suite} />
            <p className="ws-card-names">
              {names.first}
              {names.second ? (
                <>
                  {" "}
                  <small>{names.joiner}</small> {names.second}
                </>
              ) : null}
            </p>
            <p className="ws-card-facts">
              {[formatFullDay(site.weddingDate), site.locationSummary].filter(Boolean).map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </p>
            <h1>{title}</h1>
          </header>
          {children}
        </div>
      </div>
    </section>
  );
}

/** For somebody who follows an old link to a part the couple have not filled. */
export function NothingYet({ slug }: { slug: string }) {
  return (
    <div className="ws-wrap ws-nothing">
      <p>There is nothing here yet.</p>
      <MoreLink href={`/${slug}`}>Back to the first page</MoreLink>
    </div>
  );
}

function Section({
  id,
  name,
  title,
  split = false,
  children,
  action,
}: {
  id?: string;
  // Which section this is, for a design that sets one of them differently.
  name: string;
  title?: string;
  split?: boolean;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="ws-section" id={id} data-section={name} data-split={split && Boolean(title)}>
      <div className="ws-wrap">
        {title ? <h2>{title}</h2> : null}
        <div className="ws-section-body">
          {children}
          {action ? <p className="ws-section-action">{action}</p> : null}
        </div>
      </div>
    </section>
  );
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href as Route} className="ws-link">
      {children}
    </Link>
  );
}

/**
 * The invitation itself, straight after the opening screen: the couple's own
 * words, alone on the page.
 *
 * Once the couple's photograph has the opening, the design's own follows here,
 * edge to edge and with nothing on top of it.
 */
export function WelcomeSection({
  snapshot,
  headline,
  photo,
}: {
  snapshot: SiteSnapshot;
  headline: string | null;
  photo: { photo: string; focus: string } | null;
}) {
  const { site } = snapshot;
  const { subtitle, tagline } = site;
  const lead = headline ?? subtitle ?? tagline;
  const suite = suiteFor(snapshot);
  const rest = [subtitle, tagline].filter((line) => line && line !== lead);
  if (!lead && !photo) return null;
  return (
    <section className="ws-invite">
      {lead ? (
        <div className="ws-invite-words ws-wrap">
          {suite ? <Crest suite={suite} /> : null}
          <p className="ws-invite-lead">
            <InkedWords text={lead} />
          </p>
          {rest.map((line) => (
            <p key={line} className="ws-invite-line">
              {line}
            </p>
          ))}
        </div>
      ) : null}
      {photo ? (
        <div className="ws-invite-photo" aria-hidden="true">
          <Image
            src={photo.photo}
            alt=""
            fill
            // On a phone the band is upright, and a landscape picture is cropped to fill it.
            sizes="(min-width: 900px) 100vw, 170vw"
            className="ws-cover-fit ws-drift"
            style={{ objectPosition: photo.focus }}
          />
          {LIVING_SCENES[photo.photo] ? <LivingPhoto scene={LIVING_SCENES[photo.photo]} /> : null}
        </div>
      ) : null}
    </section>
  );
}

// The couple's own sentence, inked in word by word as a guest reaches it. The
// spaces stay between the words, so it copies, wraps and reads aloud as written.
function InkedWords({ text }: { text: string }) {
  const words = text.split(/\s+/);
  return words.map((word, index) => (
    <Fragment key={index}>
      {index ? " " : null}
      <span className="ws-ink" style={{ "--at": (index / words.length).toFixed(3) } as CSSProperties}>
        {word}
      </span>
    </Fragment>
  ));
}

/**
 * Every celebration, in the order it happens, under the day it happens on.
 * Each one answers the four questions a guest actually has: when, where, what
 * to wear, and how to get there.
 */
export function EventsSection({
  events,
  slug,
  title,
  suite = null,
  brief = false,
  layout,
  alreadyShown = [],
}: {
  events: SiteSnapshot["events"];
  slug: string;
  title?: string;
  suite?: Suite | null;
  // On a page that goes on to other things: when and where, and a way to the rest.
  brief?: boolean;
  // How the design sets them out, so each photograph is fetched as large as it is drawn.
  layout?: FestivityLayout;
  // Pictures a guest has seen further up this same page.
  alreadyShown?: string[];
}) {
  if (!events.length) return null;
  const days = groupByDay(events);
  // One celebration alone is the whole wedding, and is told in full.
  const short = brief && events.length > 1;
  // Couples often reuse one venue picture for several events. Seen once it is
  // a photograph; seen five times it is wallpaper.
  const shownImages = new Set<string>(alreadyShown);
  let photographs = 0;
  // A poster is upright and most photographs are not, so more is fetched than shows.
  const imageSizes =
    suite?.kind === "marquee"
      ? "(min-width: 900px) 80vw, 170vw"
      : layout === "wide"
        ? "100vw"
        : "(min-width: 900px) 60vw, 100vw";

  return (
    <section className="ws-section ws-fest" id="celebrations">
      {title ? (
        <div className="ws-wrap">
          <h2>{title}</h2>
        </div>
      ) : null}
      {days.map((day) => {
        // The wedding itself, among several days. Alone it needs no setting apart.
        const grand = suite !== null && days.length > 1 && day.key === suite.weddingDay;
        return (
          <section key={day.key} className={grand ? "ws-fest-day ws-fest-grand ws-deep" : "ws-fest-day"}>
            {grand && suite.kind === "garland" ? <Garland corners={["top-left", "bottom-right"]} /> : null}
            {grand && suite.kind === "toran" ? <Toran /> : null}
            {grand && suite.kind === "fresco" ? <PaintedArch /> : null}
            {grand && suite.kind === "pearls" ? <Pearls /> : null}
            {grand && suite.kind === "tracery" ? <RoseWindow /> : null}
            {grand && suite.kind === "moongate" ? <MoonGate /> : null}
            {grand && suite.kind === "lattice" ? <Lattice /> : null}
            {grand && isBower(suite) ? <Bower /> : null}
            {grand && suite.kind === "kolam" ? (
              <>
                <RiceKolam />
                <Swag />
              </>
            ) : null}
            {grand && suite.scene ? (
              <div className="ws-fest-scene" aria-hidden="true">
                <Image
                  src={suite.scene.photo}
                  alt=""
                  fill
                  // Upright on a phone, and cropped to it from a landscape picture.
                  sizes="(min-width: 900px) 100vw, 280vw"
                  className="ws-cover-fit"
                  style={{ objectPosition: suite.scene.focus }}
                />
                {LIVING_SCENES[suite.scene.photo] ? <LivingPhoto scene={LIVING_SCENES[suite.scene.photo]} /> : null}
              </div>
            ) : null}
            <div className="ws-wrap">
              {grand && suite.kind === "lamps" ? <StandingLamps /> : null}
              {grand ? <Crest suite={suite} /> : null}
              <h3>
                <span>{day.weekday}</span> <small>{day.label ? `${day.date}, ${day.label}` : day.date}</small>
              </h3>
            </div>
            <div className="ws-fest-events" data-count={day.items.length}>
              {day.items.map((event) => {
                const image = event.imageUrl && !shownImages.has(event.imageUrl) ? event.imageUrl : null;
                if (image) {
                  shownImages.add(image);
                  photographs += 1;
                }
                return (
                  <StaggerItem key={event.id} className="ws-event">
                    <article data-image={Boolean(image)} data-side={photographs % 2 ? "left" : "right"}>
                      {image ? (
                        <div className="ws-event-image">
                          <Image src={image} alt="" fill sizes={imageSizes} className="ws-cover-fit ws-drift" />
                        </div>
                      ) : null}
                      <div className="ws-event-text">
                        <div>
                          <h4>
                            {event.title}
                            {audienceLabels[event.audience] ? <span>{audienceLabels[event.audience]}</span> : null}
                          </h4>
                          {event.subtitle ? <p className="ws-event-sub">{event.subtitle}</p> : null}
                          {event.description && !(short && event.subtitle) ? <p className="ws-event-about">{event.description}</p> : null}
                        </div>
                        <div className="ws-event-details">
                          <dl>
                            <div>
                              <dt>When</dt>
                              <dd>{formatClockRange(event.startDateTime, event.endDateTime) ?? "Time to be announced"}</dd>
                            </div>
                            <div>
                              <dt>Where</dt>
                              <dd>
                                {event.locationName}
                                <PlaceRest name={event.locationName} address={event.fullAddress} />
                              </dd>
                            </div>
                            {event.dressCode && !short ? (
                              <div>
                                <dt>Wear</dt>
                                <dd>{event.dressCode}</dd>
                              </div>
                            ) : null}
                            {event.notes && !short ? (
                              <div>
                                <dt>Note</dt>
                                <dd>{event.notes}</dd>
                              </div>
                            ) : null}
                          </dl>
                          <EventActions event={event} slug={slug} />
                        </div>
                      </div>
                    </article>
                  </StaggerItem>
                );
              })}
            </div>
          </section>
        );
      })}
      {events.length > 1 ? (
        <div className="ws-wrap">
          <p className="ws-section-action">
            {short ? <MoreLink href={`/${slug}/events`}>What to wear and other details</MoreLink> : null}
            <a href={`/${slug}/calendar`} className="ws-link" download>
              Add every celebration to my calendar
            </a>
          </p>
        </div>
      ) : null}
    </section>
  );
}

// "Palm Garden Terrace, Jumeirah Beach Road, Dubai" printed under "Palm Garden
// Terrace" says the venue twice.
function PlaceRest({ name, address }: { name: string; address: string }) {
  const rest = address?.startsWith(name) ? address.slice(name.length).replace(/^[\s,·-]+/, "") : address;
  return rest ? <span>{rest}</span> : null;
}

function EventActions({ event, slug }: { event: SiteSnapshot["events"][number]; slug: string }) {
  const directions = directionsUrl(event);
  const phone = event.contactPhone?.replace(/[^\d+]/g, "");
  return (
    <ul className="ws-event-actions">
      {directions ? (
        <li>
          <a href={directions} target="_blank" rel="noreferrer">
            <MapPin aria-hidden="true" />
            Directions<span className="sr-only"> to {event.title}</span>
          </a>
        </li>
      ) : null}
      <li>
        <details className="ws-calendar">
          <summary>
            <CalendarPlus aria-hidden="true" />
            Add to calendar<span className="sr-only">: {event.title}</span>
          </summary>
          <ul>
            <li>
              <a href={googleCalendarUrl(event)} target="_blank" rel="noreferrer">
                Google Calendar
              </a>
            </li>
            <li>
              <a href={`/${slug}/calendar?event=${encodeURIComponent(event.id)}`} download>
                Apple or Outlook
              </a>
            </li>
          </ul>
        </details>
      </li>
      {event.contactName && phone ? (
        <li>
          <a href={`tel:${phone}`}>
            <Phone aria-hidden="true" />
            Call {event.contactName}
          </a>
        </li>
      ) : event.contactName ? (
        <li>Questions? Ask {event.contactName}</li>
      ) : null}
    </ul>
  );
}

export function ScheduleSection({ items, title }: { items: SiteSnapshot["scheduleItems"]; title?: string }) {
  if (!items.length) return null;
  return (
    <Section name="schedule" title={title}>
      {groupByDay(items).map((day) => (
        <section key={day.key} className="ws-day">
          <h3>
            <span>{day.weekday}</span> <small>{day.label ? `${day.date}, ${day.label}` : day.date}</small>
          </h3>
          <ol className="ws-times">
            {day.items.map((item) => (
              <li key={item.id}>
                <p className="ws-times-clock">{formatClock(item.startDateTime) ?? "Time to come"}</p>
                <div>
                  <h4>{item.title}</h4>
                  {item.locationName ? <p className="ws-event-sub">{item.locationName}</p> : null}
                  {item.description ? <p>{item.description}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </Section>
  );
}

export function StorySection({
  milestones,
  slug,
  condensed = false,
  title,
}: {
  milestones: SiteSnapshot["storyMilestones"];
  slug?: string;
  condensed?: boolean;
  title?: string;
}) {
  if (!milestones.length) return null;
  const items = condensed ? milestones.slice(0, 3) : milestones;
  const hidden = milestones.length > items.length;
  return (
    <Section
      name="story"
      title={title}
      action={hidden && slug ? <MoreLink href={`/${slug}/story`}>Read the whole story</MoreLink> : null}
    >
      <ol className={condensed ? "ws-chapters" : "ws-chapters ws-chapters-long"} data-count={items.length}>
        {items.map((milestone, index) => (
          <li key={milestone.id}>
            <StaggerItem index={index}>
              {milestone.imageUrl ? (
                <div className="ws-chapter-image">
                  <Image
                    src={milestone.imageUrl}
                    alt=""
                    fill
                    sizes="(min-width: 900px) 58vw, 100vw"
                    className="ws-cover-fit ws-drift"
                  />
                </div>
              ) : null}
              <div className="ws-chapter-text">
                <p className="ws-kicker">{milestone.eventDateLabel}</p>
                <h3>{milestone.title}</h3>
                <p>{milestone.description}</p>
              </div>
            </StaggerItem>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function DressCodeSection({ guides, title }: { guides: SiteSnapshot["dressCodeGuides"]; title?: string }) {
  if (!guides.length) return null;
  return (
    <Section name="dress" title={title}>
      <ul className="ws-dress">
        {guides.map((guide) => (
          <li key={guide.id}>
            {guide.palette.length ? (
              <ul className="ws-swatches" aria-label={`Colours for ${guide.eventTitle ?? guide.title}`}>
                {guide.palette.map((color, index) => (
                  <li key={`${color}-${index}`} style={{ backgroundColor: color }} title={color} />
                ))}
              </ul>
            ) : guide.inspirationImage ? (
              <div className="ws-dress-image">
                <Image src={guide.inspirationImage} alt="" fill sizes="(min-width: 900px) 33vw, 92vw" className="ws-cover-fit" />
              </div>
            ) : null}
            {guide.eventTitle ? <p className="ws-kicker">{guide.eventTitle}</p> : null}
            <h3>{guide.title}</h3>
            <p>{guide.guidance}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const travelLabels: Record<string, string> = {
  AIRPORT: "Flying in",
  TRANSPORT: "Getting around",
  HOTELS: "Where to stay",
  PARKING: "Parking",
  FAQ: "Good to know",
  RECOMMENDATIONS: "While you're here",
  WHAT_TO_BRING: "What to bring",
  EMERGENCY: "If you need help",
};

export function TravelSection({ items, title }: { items: SiteSnapshot["travelGuideItems"]; title?: string }) {
  if (!items.length) return null;
  return (
    <Section name="travel" title={title} split>
      <dl className="ws-rows">
        {items.map((item) => (
          <div key={item.id}>
            <dt>
              <span className="ws-kicker">{travelLabels[item.category] ?? formatEnumLabel(item.category, "Good to know")}</span>
              <span className="ws-row-title">{item.title}</span>
            </dt>
            <dd>
              <p>{item.description}</p>
              {item.url ? (
                <a href={item.url} target="_blank" rel="noreferrer" className="ws-link">
                  Open the link<span className="sr-only"> for {item.title}</span>
                </a>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/** Questions and the couple's own small notes: the same thing to a guest. */
export function QuestionsSection({
  faqItems,
  tidbits,
  title,
}: {
  faqItems: SiteSnapshot["faqItems"];
  tidbits: SiteSnapshot["tidbits"];
  title?: string;
}) {
  if (!faqItems.length && !tidbits.length) return null;
  return (
    <Section name="questions" title={title} split>
      <div className="ws-questions">
        {faqItems.map((item) => (
          <details key={item.id}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
        {tidbits.map((item) => (
          <details key={item.id}>
            <summary>{item.title}</summary>
            <p>{item.body}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

export function GallerySection({
  assets,
  slug,
  condensed = false,
  title,
}: {
  assets: SiteSnapshot["mediaAssets"];
  slug?: string;
  condensed?: boolean;
  title?: string;
}) {
  const photos = assets.filter((asset) => asset.category === "GALLERY");
  if (!photos.length) return null;
  const items = condensed ? photos.slice(0, 7) : photos;
  return (
    <Section
      name="photos"
      title={title}
      action={
        items.length < photos.length && slug ? (
          <MoreLink href={`/${slug}/gallery`}>See all {photos.length} photographs</MoreLink>
        ) : null
      }
    >
      <PhotoWall
        photos={items.map(({ id, url, title: name, caption, altText }) => ({ id, url, title: name, caption, altText }))}
      />
    </Section>
  );
}

export function VideoSection({ videos, title }: { videos: SiteSnapshot["embeddedVideos"]; title?: string }) {
  if (!videos.length) return null;
  return (
    <Section name="films" title={title}>
      <ul className="ws-films" data-count={videos.length}>
        {videos.map((video) => (
          <li key={video.id}>
            <FilmFrame title={video.title} youtubeId={video.youtubeId} thumbnailUrl={video.thumbnailUrl} />
            <h3>{video.title}</h3>
            <p className="ws-event-sub">{video.typeLabel}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function RegistrySection({ links, title }: { links: SiteSnapshot["registryLinks"]; title?: string }) {
  if (!links.length) return null;
  return (
    <Section name="gifts" title={title} split>
      <p className="ws-lead">Having you with us is the gift. If you would still like to give something, these are our choices.</p>
      <ul className="ws-gifts">
        {links.map((link) => (
          <li key={link.id}>
            {/* nofollow: outbound commercial links the couple chose. */}
            <a href={link.url} target="_blank" rel="noopener noreferrer nofollow">
              <span className="ws-row-title">{link.label}</span>
              {link.note ? <span>{link.note}</span> : null}
              <ArrowUpRight aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
