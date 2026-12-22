import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarPlus, MapPin, Phone } from "lucide-react";

import { FilmFrame } from "@/components/public/film-frame";
import { PhotoWall } from "@/components/public/photo-wall";
import { StaggerItem } from "@/components/public/motion-primitives";
import { googleCalendarUrl } from "@/lib/calendar";
import { audienceLabels } from "@/lib/rsvp-events";
import { formatEnumLabel } from "@/lib/utils";
import { directionsUrl, formatClock, formatClockRange, groupByDay } from "@/lib/wedding-format";
import type { SiteSnapshot } from "@/types";

export { HeroSection } from "@/components/public/hero";

// The guest-facing sections.
//
// THE COUPLE SPEAK, NOT THE PRODUCT. Headings are the two or three words a
// family would use ("Our story", "What to wear"); there is no sentence under
// them explaining what the section is for. Nothing here says "coming soon": a
// section with nothing in it is simply not drawn (lib/wedding-sections.ts).
//
// THE PAGE IS PAPER, NOT PANELS. Things are set apart by a hairline and by
// space. There are no cards, and so never a card inside a card.

/** An inner page's title. The home page's h1 is the couple's names. */
export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="ws-wrap ws-page-title">
      <h1>{title}</h1>
      {children ? <p>{children}</p> : null}
    </header>
  );
}

/** For somebody who follows an old link to a part the couple have not filled. */
export function NothingYet({ slug }: { slug: string }) {
  return (
    <div className="ws-wrap ws-page-title">
      <p>There is nothing here yet.</p>
      <MoreLink href={`/${slug}`}>Back to the first page</MoreLink>
    </div>
  );
}

function Section({
  id,
  title,
  tone,
  split = false,
  children,
  action,
}: {
  id?: string;
  title?: string;
  tone?: "tint";
  split?: boolean;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="ws-section" id={id} data-tone-band={tone} data-split={split && Boolean(title)}>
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

/** The couple's own words, straight after the opening screen. */
export function WelcomeSection({ snapshot, headline }: { snapshot: SiteSnapshot; headline: string | null }) {
  const { subtitle, tagline } = snapshot.site;
  const lead = headline ?? subtitle ?? tagline;
  const rest = [subtitle, tagline].filter((line) => line && line !== lead);
  if (!lead) return null;
  return (
    <section className="ws-welcome">
      <div className="ws-wrap">
        <p className="ws-welcome-lead">{lead}</p>
        {rest.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </section>
  );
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
}: {
  events: SiteSnapshot["events"];
  slug: string;
  title?: string;
}) {
  if (!events.length) return null;
  const days = groupByDay(events);
  // Couples often reuse one venue picture for several events. Seen once it is
  // a photograph; seen five times it is wallpaper.
  const shownImages = new Set<string>();

  return (
    <Section id="celebrations" title={title}>
      {days.map((day) => (
        <section key={day.key} className="ws-day">
          <h3>
            <span>{day.weekday}</span> <small>{day.label ? `${day.date}, ${day.label}` : day.date}</small>
          </h3>
          <div className="ws-day-events">
            {day.items.map((event, index) => {
              const image = event.imageUrl && !shownImages.has(event.imageUrl) ? event.imageUrl : null;
              if (image) shownImages.add(image);
              return (
                <StaggerItem key={event.id} index={index} className="ws-event">
                  <article data-image={Boolean(image)}>
                    <div className="ws-event-text">
                      <p className="ws-event-time">
                        {formatClockRange(event.startDateTime, event.endDateTime) ?? "Time to be announced"}
                      </p>
                      <h4>
                        {event.title}
                        {audienceLabels[event.audience] ? <span>{audienceLabels[event.audience]}</span> : null}
                      </h4>
                      {event.subtitle ? <p className="ws-event-sub">{event.subtitle}</p> : null}
                      <p className="ws-event-place">
                        <strong>{event.locationName}</strong>
                        <PlaceRest name={event.locationName} address={event.fullAddress} />
                      </p>
                      {event.description ? <p className="ws-event-about">{event.description}</p> : null}
                      {event.dressCode || event.notes ? (
                        <dl>
                          {event.dressCode ? (
                            <div>
                              <dt>Wear</dt>
                              <dd>{event.dressCode}</dd>
                            </div>
                          ) : null}
                          {event.notes ? (
                            <div>
                              <dt>Note</dt>
                              <dd>{event.notes}</dd>
                            </div>
                          ) : null}
                        </dl>
                      ) : null}
                      <EventActions event={event} slug={slug} />
                    </div>
                    {image ? (
                      <div className="ws-event-image">
                        <Image src={image} alt="" fill sizes="(min-width: 900px) 260px, 92vw" className="ws-cover-fit" />
                      </div>
                    ) : null}
                  </article>
                </StaggerItem>
              );
            })}
          </div>
        </section>
      ))}
      {events.length > 1 ? (
        <p className="ws-section-action">
          <a href={`/${slug}/calendar`} className="ws-link" download>
            Add every celebration to my calendar
          </a>
        </p>
      ) : null}
    </Section>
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
    <Section title={title}>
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
                    sizes={condensed ? "(min-width: 900px) 33vw, 92vw" : "(min-width: 900px) 50vw, 92vw"}
                    className="ws-cover-fit"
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
    <Section title={title} tone="tint">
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
    <Section title={title} split>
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
    <Section title={title} split>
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
    <Section title={title}>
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
    <Section title={title} split>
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
