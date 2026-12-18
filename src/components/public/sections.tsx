import type { Route } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Clock3, Gift, Heart, MapPin, PlayCircle, Sparkles } from "lucide-react";

import { CoupleMonogram } from "@/components/public/couple-monogram";
import { TraditionDivider } from "@/components/public/tradition-divider";
import {
  ornamentKindFor,
  TemplateMotif,
  usesKolamOrnament,
  usesPalaceOrnament,
  usesTempleOrnament,
} from "@/components/public/motifs";
import { ChapelHeroArch } from "@/components/public/chapel-ornament";
import { DesertHeroArch } from "@/components/public/desert-ornament";
import { GirihHeroArch } from "@/components/public/girih-ornament";
import { LanternHeroArch } from "@/components/public/lantern-ornament";
import { PalaceHeroArch } from "@/components/public/palace-ornament";
import { TempleHeroArch, ToranGarland } from "@/components/public/temple-ornament";
import { ParallaxLayer, StaggerGroup, StaggerItem } from "@/components/public/motion-primitives";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { GallerySpotlight } from "@/components/public/gallery-spotlight";
import { WeddingCountdown } from "@/components/public/wedding-countdown";
import { findTemplateByKey } from "@/lib/template-registry";
import { getYoutubeEmbedUrl } from "@/lib/youtube";
import { cn, formatDate, formatEnumLabel, formatTimeRange, groupBy } from "@/lib/utils";
import type { SiteSnapshot } from "@/types";

function glassPanel(className?: string) {
  return cn(
    "rounded-[calc(var(--radius)-0.35rem)] glass-panel border border-[color:var(--accent)]/14",
    className,
  );
}

// Facts a GUEST wants, drawn from the couple's own wedding.
//
// These tiles used to report the product's own statistics — "5 milestones
// shared", "5 curated events", "RSVP, gallery, messages". That is dashboard
// language on an invitation: a guest has no use for how many milestones were
// entered, and a count of events tells them nothing they can act on. One hero
// went further and printed "A spacious, modern layout that keeps guests
// oriented at a glance" — the template describing its own design, on somebody's
// wedding site.
//
// Every value below is real content or it is not shown. A couple who has not
// filled in a dress code gets three tiles instead of four, never a tile reading
// "Not set", because an invitation with blanks in it is worse than a shorter one.
function heroFacts(snapshot: SiteSnapshot) {
  const first = snapshot.events[0];
  const facts: Array<{ label: string; value: string }> = [];

  if (first?.dayLabel) facts.push({ label: "First celebration", value: `${first.title}, ${first.dayLabel}` });
  else if (first?.title) facts.push({ label: "First celebration", value: first.title });

  if (first?.locationName) facts.push({ label: "Where", value: first.locationName });
  if (first?.dressCode) facts.push({ label: "Dress code", value: first.dressCode });

  // Only worth saying when there is more than one day to keep straight — which
  // is the whole premise of the product, and a single-event wedding should not
  // be told it has "1 day".
  const days = new Set(snapshot.events.map((event) => event.dayLabel).filter(Boolean));
  if (days.size > 1) facts.push({ label: "Across", value: `${days.size} days of celebration` });

  if (facts.length === 0 && snapshot.site.locationSummary) {
    facts.push({ label: "Where", value: snapshot.site.locationSummary });
  }
  return facts;
}

function factCard(fact: { label: string; value: string }, className?: string) {
  return (
    <div key={fact.label} className={glassPanel(cn("px-4 py-4", className))}>
      <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">{fact.label}</p>
      <p className="mt-3 text-base font-semibold text-[color:var(--text)]">{fact.value}</p>
    </div>
  );
}

function HeroMediaFrame({
  snapshot,
  className,
  imageClassName,
  imageSizes = "100vw",
  hasBackdrop = false,
}: {
  snapshot: SiteSnapshot;
  className?: string;
  imageClassName?: string;
  imageSizes?: string;
  // True when the TEMPLATE brings its own hero photograph (registry
  // `heroBackdrop`). It is already painting behind this frame, so a frame with
  // no couple photo in it must get out of the way instead of composing a
  // substitute over the top of it.
  hasBackdrop?: boolean;
}) {
  // Owner-only. A guest should never be told the site is unfinished, and the
  // fallbacks below are meant to stand on their own for a couple who simply
  // never uploads anything.
  const addPhotoHint = snapshot.ownerPreview ? (
    <div className="absolute inset-x-0 bottom-0 flex justify-center p-4">
      <p className="rounded-full bg-black/45 px-4 py-2 text-xs uppercase tracking-[0.18em] text-white/90 backdrop-blur">
        Add a hero photo in Settings to replace this
      </p>
    </div>
  ) : null;

  return (
    <div className={cn("relative overflow-hidden rounded-[calc(var(--radius)+0.2rem)]", className)}>
      {snapshot.site.heroVideoUrl ? (
        /* `poster` is the fix that matters here. Without it this element is a
           black box until the first frame decodes, and if the video never
           arrives — a slow link, a codec the browser will not take, a 404 on a
           URL the couple pasted — it stays black permanently, because the
           image branch below is unreachable once heroVideoUrl is set. The
           couple's own hero photo is exactly the right still to hold that
           space, and it is already loaded for the card elsewhere on the page.

           This stays a server component, so there is no onError to catch a
           failure in: the poster IS the error state. */
        <video
          src={snapshot.site.heroVideoUrl}
          poster={snapshot.site.heroImageUrl ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          className={cn("h-full w-full object-cover", imageClassName)}
        />
      ) : snapshot.site.heroImageUrl ? (
        <Image
          src={snapshot.site.heroImageUrl}
          alt={snapshot.site.coupleNames}
          width={1600}
          height={900}
          priority
          sizes={imageSizes}
          className={cn("h-full w-full object-cover", imageClassName)}
        />
      ) : hasBackdrop ? (
        // THE DESIGN'S OWN PHOTOGRAPH IS ALREADY THERE, so this frame defers to
        // it. The composed dusk below was correct when the ornamented templates
        // had no photography of their own; now that all twelve set a
        // `heroBackdrop` it is a dead colour slab — 300x400 at 390, up to
        // 800x540 at 1440 — and on the two `cinematic` templates, where this
        // frame is `absolute inset-0`, it covered the design's photograph
        // entirely. cinematic-modern's hero showed no picture at all.
        //
        // Transparent, not removed: the frame still carries the band's
        // rounding, the bottom gradient below, and the owner's hint.
        <div className={cn("h-full w-full", imageClassName)}>{addPhotoHint}</div>
      ) : (
        // No photo and no backdrop — the four destination templates, which set
        // no `heroBackdrop` because on them the couple's own photograph IS the
        // design and a stand-in drawn by us would be a different product.
        //
        // bg-hero-mesh was a fixed warm-beige gradient from the Tailwind
        // config, which is the one thing this must not be: the destination
        // heroes lay white copy over a four-stop dark scrim, so a pale slab
        // left the couple's names unreadable, and every template got the same
        // beige regardless of palette.
        //
        // This composes a dusk from the template's own --primary and --accent,
        // so Shoreline Blue reads as a blue evening and Palm & Teak as a green
        // one, and it is dark enough at the bottom for the copy that sits there.
        <div
          className={cn("h-full w-full", imageClassName)}
          style={{
            backgroundImage: [
              "radial-gradient(ellipse 90% 60% at 50% 8%, color-mix(in srgb, var(--accent) 45%, transparent), transparent 70%)",
              "linear-gradient(170deg, color-mix(in srgb, var(--primary) 78%, #000) 0%, color-mix(in srgb, var(--primary) 58%, var(--accent)) 54%, color-mix(in srgb, var(--accent) 62%, #000) 100%)",
            ].join(", "),
          }}
        >
          {addPhotoHint}
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
    </div>
  );
}

function HeroCopy({ snapshot, large = false, dark = false }: { snapshot: SiteSnapshot; large?: boolean; dark?: boolean }) {
  return (
    <div className="max-w-3xl">
      {/* The brand-name badge used to sit here, immediately above the
          headline, rendering "KAMMONBEGINNINGS" on top of "Kamesh weds
          Monisha". It said nothing the heading below did not say better. */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-2",
            dark
              ? "bg-black/45 text-white ring-1 ring-white/20"
              // bg-white/78 was a LITERAL white at 78% carrying --muted type -
              // the same defect already fixed on the buttons. On a dark palette
              // it is simply the wrong material, and over a photograph 22% of
              // the picture came through and dragged the label with it: these
              // pills measured 1.00-2.62:1, and 2.6 of that was live before any
              // of this work. The wedding date is primary information, not a
              // caption, so it takes --text on the template's own surface.
              //
              // The ring is color-mix rather than `ring-...-/20` because
              // Tailwind 3 drops an opacity modifier on an arbitrary var()
              // colour and falls back to its default blue - which is what
              // these pills were actually rendering. See the day badge below.
              : "bg-[color:var(--surface)] text-[color:var(--text)] ring-1 ring-[color:color-mix(in_srgb,var(--accent)_20%,transparent)]",
          )}
        >
          <CalendarDays className="h-4 w-4" />
          {formatDate(snapshot.site.weddingDate)}
        </span>
        {snapshot.site.locationSummary ? (
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2",
              dark
              ? "bg-black/45 text-white ring-1 ring-white/20"
              // bg-white/78 was a LITERAL white at 78% carrying --muted type -
              // the same defect already fixed on the buttons. On a dark palette
              // it is simply the wrong material, and over a photograph 22% of
              // the picture came through and dragged the label with it: these
              // pills measured 1.00-2.62:1, and 2.6 of that was live before any
              // of this work. The wedding date is primary information, not a
              // caption, so it takes --text on the template's own surface.
              //
              // The ring is color-mix rather than `ring-...-/20` because
              // Tailwind 3 drops an opacity modifier on an arbitrary var()
              // colour and falls back to its default blue - which is what
              // these pills were actually rendering. See the day badge below.
              : "bg-[color:var(--surface)] text-[color:var(--text)] ring-1 ring-[color:color-mix(in_srgb,var(--accent)_20%,transparent)]",
            )}
          >
            <MapPin className="h-4 w-4" />
            {snapshot.site.locationSummary}
          </span>
        ) : null}
      </div>
      <h1
        // FLUID, because it was not. The couple's names rendered at 60-72px at
        // 1440, 1920 AND 2560 - the step classes stop at the lg breakpoint, so
        // a name that filled a laptop looked lost on a 27-inch screen.
        // --step-display is a clamp, so it keeps a floor on a phone and reaches
        // ~84px on an ultrawide. overflow-wrap matters here: a long pair like
        // "Alexandra & Christopher" has to break rather than overflow at 320px.
        style={{
          fontSize: large ? "var(--step-display)" : "var(--step-h2)",
          overflowWrap: "break-word",
        }}
        className={cn(
          "mt-6 font-display leading-[0.95]",
          dark ? "text-white" : "text-[color:var(--text)]",
        )}
      >
        {snapshot.site.headline}
      </h1>
      {(snapshot.site.subtitle ?? snapshot.site.tagline) ? (
        <p
          className={cn(
            "mt-5 max-w-2xl text-base leading-8 sm:text-lg",
            dark ? "text-white/78" : "text-[color:var(--muted)]",
          )}
        >
          {snapshot.site.subtitle ?? snapshot.site.tagline}
        </p>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild>
          <Link href={`/${snapshot.site.slug}/story` as Route}>Our Story</Link>
        </Button>
        <Button asChild variant={dark ? "secondary" : "outline"}>
          <Link href={`/${snapshot.site.slug}/events` as Route}>Events</Link>
        </Button>
        <Button asChild variant={dark ? "secondary" : "outline"}>
          <Link href={`/${snapshot.site.slug}/rsvp` as Route}>RSVP</Link>
        </Button>
        <Button asChild variant={dark ? "secondary" : "outline"}>
          <Link href={`/${snapshot.site.slug}/gallery` as Route}>Gallery</Link>
        </Button>
      </div>
    </div>
  );
}

function HeroSectionClassic({ snapshot, hasBackdrop }: { snapshot: SiteSnapshot; hasBackdrop: boolean }) {
  const spotlightEvent = snapshot.events[0];

  return (
    <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:p-12">
      <div className="self-center">
        <HeroCopy snapshot={snapshot} />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {heroFacts(snapshot).slice(0, 3).map((fact) => factCard(fact))}
        </div>
      </div>
      <div className="grid gap-4">
        <HeroMediaFrame snapshot={snapshot} hasBackdrop={hasBackdrop} className="min-h-[360px]" imageClassName="h-full min-h-[360px]" imageSizes="(max-width: 1024px) 100vw, 48vw" />
        <div className="grid gap-4 sm:grid-cols-[1.1fr_0.9fr]">
          <div className={glassPanel("px-5 py-5")}>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">Weekend note</p>
            <p className="mt-4 text-lg font-semibold text-[color:var(--text)]">
              A warm invitation to celebrate, travel well, and experience each event with ease.
            </p>
          </div>
          <div className={glassPanel("px-5 py-5")}>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">First event</p>
            <p className="mt-4 font-display text-3xl text-[color:var(--text)]">
              {spotlightEvent?.title ?? "Celebration begins"}
            </p>
            {spotlightEvent ? (
              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                {formatDate(spotlightEvent.startDateTime)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroSectionEditorial({ snapshot, hasBackdrop }: { snapshot: SiteSnapshot; hasBackdrop: boolean }) {
  const firstMilestone = snapshot.storyMilestones[0];
  const firstEvent = snapshot.events[0];

  return (
    <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:p-12">
      <div className="self-center">
        <HeroCopy snapshot={snapshot} large />
      </div>
      <div className="relative">
        <div className="absolute -left-4 top-10 hidden h-28 w-28 rounded-full bg-[color:var(--accent)]/16 blur-3xl lg:block" />
        <HeroMediaFrame
          snapshot={snapshot}
          hasBackdrop={hasBackdrop}
          className="ml-auto min-h-[420px] max-w-[44rem]"
          imageClassName="h-full min-h-[420px]"
          imageSizes="(max-width: 1024px) 100vw, min(44rem, 55vw)"
        />
        <div className="relative -mt-14 grid gap-4 px-4 sm:grid-cols-2">
          <div className={glassPanel("px-5 py-5")}>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">Story highlight</p>
            <p className="mt-3 font-display text-3xl text-[color:var(--text)]">
              {firstMilestone?.title ?? "Our favourite chapter"}
            </p>
            <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
              {firstMilestone?.description ?? "Every chapter of the journey has a place in this experience."}
            </p>
          </div>
          <div className={glassPanel("px-5 py-5")}>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">Upcoming event</p>
            <p className="mt-3 text-lg font-semibold text-[color:var(--text)]">
              {firstEvent?.title ?? "Weekend celebration"}
            </p>
            <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
              {firstEvent ? `${formatDate(firstEvent.startDateTime)} at ${firstEvent.locationName}` : "Guests will find timing, maps, and details here."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroSectionSplit({ snapshot, hasBackdrop }: { snapshot: SiteSnapshot; hasBackdrop: boolean }) {
  const firstEvent = snapshot.events[0];

  return (
    <div className="grid overflow-hidden lg:grid-cols-[0.88fr_1.12fr]">
      <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-14">
        <HeroCopy snapshot={snapshot} />
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {heroFacts(snapshot).slice(0, 2).map((fact) => factCard(fact))}
        </div>
      </div>
      <div className="relative min-h-[520px] border-t border-[color:var(--accent)]/14 lg:border-l lg:border-t-0">
        <HeroMediaFrame snapshot={snapshot} hasBackdrop={hasBackdrop} className="absolute inset-0 rounded-none" imageClassName="h-full min-h-[520px]" imageSizes="(max-width: 1024px) 100vw, 56vw" />
        <div className="absolute inset-0 bg-gradient-to-l from-black/12 via-transparent to-[color:var(--background)]/16" />
        <div className="absolute bottom-6 left-6 right-6 grid gap-4 sm:grid-cols-2">
          {/* This panel used to read "A spacious, modern layout that keeps
              guests oriented at a glance" — the template describing its own
              design, printed on a couple's wedding site. A guest reading an
              invitation wants to know where to be, not what the page is made
              of. It now carries the location, falling back to the day rather
              than to a boast. */}
          <div className={glassPanel("px-5 py-5")}>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">
              {firstEvent?.locationName ? "Where" : "When"}
            </p>
            <p className="mt-3 text-lg font-semibold text-[color:var(--text)]">
              {firstEvent?.locationName ??
                firstEvent?.dayLabel ??
                snapshot.site.locationSummary ??
                formatDate(snapshot.site.weddingDate)}
            </p>
          </div>
          <div className={glassPanel("px-5 py-5")}>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">First stop</p>
            <p className="mt-3 font-display text-3xl text-[color:var(--text)]">
              {firstEvent?.title ?? "Celebration details"}
            </p>
            <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
              {firstEvent ? `${formatDate(firstEvent.startDateTime)} · ${firstEvent.locationName}` : "Date, place, and guidance live here."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Destination hero: the couple's own photograph, full bleed, with their names
// set over it.
//
// Unlike the cultural templates this carries NO ornament. On a destination site
// the photograph is the design — Como, Santorini, Bali all look completely
// different because the picture does, not because we drew something. Adding
// gopurams or jaali over a photo would fight it.
//
// The one real risk is legibility: the couple can upload any photograph, and a
// bright sky behind white type is unreadable. So the type never sits on the
// bare image — a two-stop scrim runs bottom-to-top under the copy, strong
// enough to hold white text over a pale image and unobtrusive over a dark one.
function HeroSectionDestination({
  snapshot,
  hasBackdrop,
  renderedAt,
}: {
  snapshot: SiteSnapshot;
  hasBackdrop: boolean;
  renderedAt: number;
}) {
  return (
    <div className="relative min-h-[640px] overflow-hidden sm:min-h-[760px]">
      <HeroMediaFrame
        snapshot={snapshot}
        hasBackdrop={hasBackdrop}
        className="absolute inset-0 rounded-none"
        imageClassName="h-full min-h-[640px] sm:min-h-[760px]"
        imageSizes="100vw"
      />
      {/* Scrim. Weighted to the bottom where the copy sits, with a lighter top
          pass so the header still reads against a bright sky. */}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(12,10,10,0.78)_0%,rgba(12,10,10,0.42)_38%,rgba(12,10,10,0.10)_66%,rgba(12,10,10,0.34)_100%)]" />

      <div className="relative flex min-h-[640px] flex-col justify-end p-7 pb-12 sm:min-h-[760px] sm:p-12 sm:pb-16 lg:p-16 lg:pb-20">
        <div className="max-w-2xl">
          <p className="text-[11px] uppercase tracking-[0.34em] text-white/75">
            Welcome to our wedding
          </p>

          <h1 className="mt-5 font-display text-5xl leading-[1.05] text-white sm:text-6xl lg:text-7xl">
            {snapshot.site.coupleNames}
          </h1>

          <span className="mt-7 block h-px w-16 bg-white/45" />

          <p className="mt-6 text-sm uppercase tracking-[0.24em] text-white/85">
            {formatDate(snapshot.site.weddingDate)}
          </p>
          {snapshot.site.locationSummary ? (
            <p className="mt-2 font-display text-2xl italic text-white/90 sm:text-3xl">
              {snapshot.site.locationSummary}
            </p>
          ) : null}

          <WeddingCountdown weddingDate={snapshot.site.weddingDate} renderedAt={renderedAt} className="hero-rise mt-8 [--rise:1]" />

          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild>
              <Link href={`/${snapshot.site.slug}/rsvp` as Route}>RSVP &amp; Travel</Link>
            </Button>
            <Button asChild variant="outline" className="border-white/40 bg-white/10 text-white hover:bg-white/20">
              <Link href={`/${snapshot.site.slug}/experience` as Route}>Getting there</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroSectionCinematic({ snapshot, hasBackdrop }: { snapshot: SiteSnapshot; hasBackdrop: boolean }) {
  const highlightEvents = snapshot.events.slice(0, 3);

  return (
    <div className="relative min-h-[620px] overflow-hidden">
      <HeroMediaFrame snapshot={snapshot} hasBackdrop={hasBackdrop} className="absolute inset-0 rounded-none" imageClassName="h-full min-h-[620px]" />
      <div className="absolute inset-0 bg-[linear-gradient(110deg,rgba(10,8,12,0.82)_0%,rgba(10,8,12,0.46)_42%,rgba(10,8,12,0.74)_100%)]" />
      <div className="absolute inset-0 premium-grid opacity-10" />
      <div className="relative grid min-h-[620px] gap-8 p-6 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:p-14">
        <div className="self-end">
          <HeroCopy snapshot={snapshot} large dark />
        </div>
        <div className="grid gap-4 self-start lg:self-center">
          {highlightEvents.map((event) => (
            <div
              key={event.id}
              className="rounded-[calc(var(--radius)-0.2rem)] border border-white/12 bg-black/26 px-5 py-5 text-white backdrop-blur-xl"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] uppercase tracking-[0.24em] text-white/60">{event.dayLabel}</p>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">
                  {formatEnumLabel(event.audience, "ALL GUESTS")}
                </span>
              </div>
              <h3 className="mt-4 font-display text-3xl text-white">{event.title}</h3>
              <p className="mt-2 text-sm leading-7 text-white/72">
                {formatDate(event.startDateTime)} · {event.locationName}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function HeroSectionCelebration({ snapshot, hasBackdrop }: { snapshot: SiteSnapshot; hasBackdrop: boolean }) {
  const highlightEvents = snapshot.events.slice(0, 4);

  return (
    <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:p-12">
      <div className="self-center">
        <div className="mb-6 inline-flex items-center gap-3 rounded-full bg-[color:var(--accent)]/12 px-4 py-2 text-sm text-[color:var(--primary)]">
          <Sparkles className="h-4 w-4" />
          A celebration across many beautiful moments and memories
        </div>
        <HeroCopy snapshot={snapshot} large />
        <div className="mt-8 flex flex-wrap gap-3">
          {highlightEvents.map((event) => (
            <span
              key={event.id}
              className="panel-soft inline-flex items-center gap-2 rounded-full border border-[color:var(--accent)]/18 px-4 py-2 text-sm text-[color:var(--muted)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[color:var(--primary)]" />
              {event.title}
            </span>
          ))}
        </div>
      </div>
      <div className="grid gap-4">
        <HeroMediaFrame snapshot={snapshot} hasBackdrop={hasBackdrop} className="min-h-[360px]" imageClassName="h-full min-h-[360px]" imageSizes="(max-width: 1024px) 100vw, 48vw" />
      </div>
    </div>
  );
}

// Photograph-led hero for the twelve designs that bring their own picture
// (registry `heroBackdrop`).
//
// These heroes used to wash the photograph back to --surface behind a column of
// copy, two media frames and a row of small information cards. The picture was
// there and paid for, and a guest saw a pale band with a beige box in it. Now the
// photograph fills the screen, a dark scrim holds the type, and the couple's
// names are the largest thing on the page - the same shape the four destination
// designs already had, kept centred so the drawn ornament still frames it.
//
// What the cards said is not lost: the date and place sit under the names, and
// the schedule, venue and dress code are the sections directly below.
function HeroSectionPhoto({ snapshot, renderedAt }: { snapshot: SiteSnapshot; renderedAt: number }) {
  const names = snapshot.site.headline?.trim() || snapshot.site.coupleNames;
  const subtitle = snapshot.site.subtitle ?? snapshot.site.tagline;

  return (
    <div className="relative flex flex-col items-center px-6 pb-16 pt-8 text-center sm:px-10 sm:pb-20 lg:pb-24">
      <p className="hero-rise text-[11px] uppercase tracking-[0.38em] text-white/80">Welcome to our wedding</p>

      <h1
        // Bigger than --step-display on purpose: on a full-screen photograph the
        // names ARE the design. The clamp keeps a floor on a 320px phone and
        // overflow-wrap breaks a long pair rather than pushing the page sideways.
        style={{ fontSize: "clamp(2.75rem, 8.5vw, 7.5rem)", overflowWrap: "break-word", "--rise": 1 } as CSSProperties}
        className="hero-photo-names hero-rise mt-5 max-w-5xl font-display leading-[0.95] text-white"
      >
        {names}
      </h1>

      <span className="hero-rise mt-7 block h-px w-20 bg-white/50" style={{ "--rise": 2 } as CSSProperties} />

      <p className="hero-rise mt-6 text-sm uppercase tracking-[0.26em] text-white/90" style={{ "--rise": 2 } as CSSProperties}>
        {formatDate(snapshot.site.weddingDate)}
        {snapshot.site.locationSummary ? <span className="text-white/60"> · </span> : null}
        {snapshot.site.locationSummary ? <span>{snapshot.site.locationSummary}</span> : null}
      </p>

      {subtitle ? (
        <p
          className="hero-rise mt-4 max-w-2xl font-display text-xl italic leading-relaxed text-white/85 sm:text-2xl"
          style={{ "--rise": 3 } as CSSProperties}
        >
          {subtitle}
        </p>
      ) : null}

      <WeddingCountdown
        weddingDate={snapshot.site.weddingDate}
        renderedAt={renderedAt}
        className="hero-rise mt-9 flex flex-col items-center [--rise:4]"
      />

      <div className="hero-rise mt-10 flex flex-wrap justify-center gap-3" style={{ "--rise": 5 } as CSSProperties}>
        <Button asChild>
          <Link href={`/${snapshot.site.slug}/rsvp` as Route}>RSVP</Link>
        </Button>
        <Button asChild variant="outline" className="border-white/40 bg-white/10 text-white hover:bg-white/20">
          <Link href={`/${snapshot.site.slug}/events` as Route}>Events</Link>
        </Button>
        <Button asChild variant="outline" className="border-white/40 bg-white/10 text-white hover:bg-white/20">
          <Link href={`/${snapshot.site.slug}/story` as Route}>Our Story</Link>
        </Button>
      </div>
    </div>
  );
}

export function HeroSection({ snapshot }: { snapshot: SiteSnapshot }) {
  const template = findTemplateByKey(snapshot.theme.templateKey);
  const heroBackdrop = template?.heroBackdrop ?? null;

  // THE BLEED DECISION IS PER VARIANT, and that is the whole point.
  //
  // Measured before this changed: every hero was 1216x661 at 1440, 1920 AND
  // 2560 - it responded to the viewport on NEITHER axis, so at 2560 it read as
  // a dashboard widget with 672px of empty page either side. But one bleed rule
  // for sixteen designs would flatten Temple Gopuram, Kolam Blush and Chapel
  // Ivory into the same wide photo band and erase the distinction /templates
  // exists to sell. So:
  //
  //   destination, cinematic  the photograph IS the design - bleed outright
  //   split, classic, editorial  widen to the 1536 rung, keep the two columns,
  //                              which simply gain better proportions
  //   celebration  the BACKGROUND bleeds while the drawn architecture stays at
  //                the measure it was drawn for. Push the arch wider and
  //                temple-gold's towers land on TempleFrame's edge towers -
  //                four gopurams in one screen - and the toran stretches into a
  //                2560px swag with a thousand pixels of nothing in the middle.
  const variant = template?.heroVariant ?? "classic";
  const photographLed = variant === "destination" || variant === "cinematic";
  // No shell at all on the photograph-led variants: their media is the band.
  // Wrapping them capped the picture at 1760px on a 2560 screen - 69% - which
  // is the same complaint one level down. Their copy carries its own container.
  const contentShell = photographLed
    ? ""
    : variant === "celebration"
      ? "section-shell"
      : "shell-wide";
  // Photographic variants get the taller band; the copy-led ones stay shorter
  // so the first call to action is not pushed under the fold. svh, not vh.
  // Every design that brings its own photograph now leads with it, full screen.
  const photoHero = Boolean(heroBackdrop);
  const heroMinVar = photoHero
    ? "var(--hero-full)"
    : photographLed || variant === "split"
      ? "var(--hero-min-tall)"
      : "var(--hero-min)";
  // The moment the page was rendered, so the countdown's first paint is real
  // numbers rather than empty tiles. The client takes over on hydration.
  const renderedAt = Date.now();

  return (
    <section className="relative w-full">
      {/* A FULL-BLEED BAND HAS NO CARD CHROME. The rounded corner, the border
          and the shadow were what made this read as a widget floating on a
          page. They go; .section-shell stays exactly as it is for everything
          BELOW the hero, because the schedule, dress code and FAQ are reading
          material and want the 1280 measure.
          Bleed is a block-level sibling at width:100% - never
          `margin-inline: calc(50% - 50vw)` with `100vw`, which includes the
          scrollbar gutter and produces real horizontal overflow that
          test:layout catches at 320px. */}
      <div
        style={{ minHeight: heroMinVar }}
        className={`relative flex w-full flex-col justify-center overflow-hidden bg-[color:var(--surface)]${
          photoHero ? " hero-on-photo hero-photo-led" : ""
        }`}
      >
        {/* THE DESIGN'S OWN PHOTOGRAPH, under the ornament rather than beside
            it. The scrim is the load-bearing part: it holds the picture at the
            band's edges and washes it back to --surface where the monogram and
            the couple's names sit, so the type keeps its contrast against the
            template's own colour instead of fighting the photograph. A hero
            that darkens for white type would be a different design; this one
            stays the light, warm invitation it already is. */}
        {heroBackdrop ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <Image
              src={heroBackdrop}
              alt=""
              fill
              sizes="100vw"
              priority
              className="hero-photo-image object-cover"
            />
            <div className="hero-photo-scrim absolute inset-0" />
          </div>
        ) : null}
        {heroBackdrop ? null : (
          <div className="absolute inset-0 bg-gradient-to-br from-white/70 via-transparent to-[color:var(--accent)]/10" />
        )}
        {/* premium-grid is a 34px crosshatch. Over a photograph it reads as a
            dirty screen, so it only paints when there is no photograph. */}
        {heroBackdrop ? null : <div className="absolute inset-0 premium-grid opacity-15" />}
        {/* Cultural ornament for the premium templates, drifting slowly as the
            hero scrolls. Sits behind everything and is purely decorative. */}
        {/* Over a photograph the tiled motif reads as a pattern on the glass,
            not on the page, so it only drifts behind the flat-tint heroes. */}
        {photoHero ? null : (
          <ParallaxLayer
            className="pointer-events-none absolute inset-0 text-[color:var(--accent)] opacity-[0.07]"
            distance={40}
          >
            <TemplateMotif
              templateKey={snapshot.theme.templateKey}
              className="h-[140%] w-full object-cover"
            />
          </ParallaxLayer>
        )}
        {/* THE ORNAMENT KEEPS THE WIDTH IT WAS DRAWN FOR, even though the band
            no longer does. These arches place their figures with edge offsets -
            TempleHeroArch's peacocks sit at left-8 / right-8 - so letting them
            inherit a 2560px band strands them in the far corners with a
            thousand pixels of nothing between, and the toran becomes a swag
            with no middle. The photograph, the scrim and the colour wash bleed;
            the drawn architecture does not. */}
        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 left-1/2 w-full -translate-x-1/2",
            // 96rem, not the content's own 7xl: these figures are placed with
            // edge offsets (left-8 / right-8), so matching the content width
            // exactly lands them ON the copy. One rung wider puts them just
            // outside it at every size - at 1920 the peacocks sit at ~224 and
            // ~1696 with the text running 320-1600.
            photographLed ? null : "max-w-[96rem]",
            photoHero ? "hero-photo-ornament" : null,
          )}
        >
          {usesTempleOrnament(snapshot.theme.templateKey) ? (
            <TempleHeroArch onPhoto={Boolean(heroBackdrop)} />
          ) : null}
          {usesPalaceOrnament(snapshot.theme.templateKey) ? <PalaceHeroArch /> : null}
          {ornamentKindFor(snapshot.theme.templateKey) === "girih" ? <GirihHeroArch /> : null}
          {ornamentKindFor(snapshot.theme.templateKey) === "chapel" ? <ChapelHeroArch /> : null}
          {ornamentKindFor(snapshot.theme.templateKey) === "lantern" ? <LanternHeroArch /> : null}
          {ornamentKindFor(snapshot.theme.templateKey) === "desert" ? <DesertHeroArch /> : null}
          {usesTempleOrnament(snapshot.theme.templateKey) ? (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 text-[color:var(--primary)]">
              <ToranGarland className="h-24 sm:h-32" />
            </div>
          ) : null}
        </div>
        {/* The CONTENT stays measured while the photograph, scrim and ornament
            run edge to edge. Which rung it gets is the per-variant decision
            above; without this the couple's names would span 2560px. */}
        <div className={cn("relative", contentShell)}>
          {usesKolamOrnament(snapshot.theme.templateKey) ||
          usesTempleOrnament(snapshot.theme.templateKey) ||
          usesPalaceOrnament(snapshot.theme.templateKey) ||
          ornamentKindFor(snapshot.theme.templateKey) ? (
            <div
              // was pt-24 sm:pt-32 - a 250px gap between a small crest and the
              // headline it crowns, which put the first visible text 183-590px
              // down every ornamented hero.
              className={cn("flex justify-center px-6 pt-6 sm:pt-8", photoHero ? "hero-photo-ornament" : null)}
            >
              <CoupleMonogram
                coupleNames={snapshot.site.coupleNames}
                // Lotus only on the Indic templates; the others crown the hero
                // with their own architectural form.
                showCrest={!ornamentKindFor(snapshot.theme.templateKey)}
              />
            </div>
          ) : null}
          {photoHero ? <HeroSectionPhoto snapshot={snapshot} renderedAt={renderedAt} /> : null}
          {!photoHero && template.heroVariant === "editorial" ? (
            <HeroSectionEditorial snapshot={snapshot} hasBackdrop={Boolean(heroBackdrop)} />
          ) : null}
          {!photoHero && template.heroVariant === "split" ? (
            <HeroSectionSplit snapshot={snapshot} hasBackdrop={Boolean(heroBackdrop)} />
          ) : null}
          {!photoHero && template.heroVariant === "cinematic" ? (
            <HeroSectionCinematic snapshot={snapshot} hasBackdrop={Boolean(heroBackdrop)} />
          ) : null}
          {!photoHero && template.heroVariant === "celebration" ? (
            <HeroSectionCelebration snapshot={snapshot} hasBackdrop={Boolean(heroBackdrop)} />
          ) : null}
          {!photoHero && template.heroVariant === "classic" ? (
            <HeroSectionClassic snapshot={snapshot} hasBackdrop={Boolean(heroBackdrop)} />
          ) : null}
          {!photoHero && template.heroVariant === "destination" ? (
            <HeroSectionDestination snapshot={snapshot} hasBackdrop={Boolean(heroBackdrop)} renderedAt={renderedAt} />
          ) : null}
        </div>
      </div>
      {/* Drawn kolam closing the hero, in place of a plain rule. */}
      {usesKolamOrnament(snapshot.theme.templateKey) ||
          usesTempleOrnament(snapshot.theme.templateKey) ||
          usesPalaceOrnament(snapshot.theme.templateKey) ||
          ornamentKindFor(snapshot.theme.templateKey) ? (
        // Each tradition draws its OWN figure. A kolam is drawn at the
        // threshold of Hindu homes, so it stays on the Indic templates only.
        <TraditionDivider templateKey={snapshot.theme.templateKey} className="mt-14" />
      ) : null}
    </section>
  );
}

// Condensed sections on the homepage only render the first few items. Without
// an explicit affordance that truncation is invisible and reads as missing
// data, so every condensed section links to its full page when (and only when)
// something was actually cut.
function SeeAllLink({ href, label }: { href: Route; label: string }) {
  return (
    <div className="mt-10 flex justify-center">
      <Button asChild variant="outline">
        <Link href={href}>
          {label}
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}

export function StorySection({
  milestones,
  slug,
  condensed = false,
}: {
  milestones: SiteSnapshot["storyMilestones"];
  slug?: string;
  condensed?: boolean;
}) {
  const items = condensed ? milestones.slice(0, 4) : milestones;
  const hiddenCount = milestones.length - items.length;

  if (!items.length) {
    return <EmptyState title="Story coming soon" description="The couple will share their milestones here soon." />;
  }

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Our Story"
        title="A timeline of moments that shaped the journey."
        description="From the first hello to the wedding countdown: every chapter of their story, beautifully told."
      />
      <div className="mt-10 grid gap-6">
        {items.map((milestone, index) => (
          <Card key={milestone.id} className={cn("overflow-hidden p-0", milestone.imageUrl ? "" : "border-[color:var(--accent)]/14")}>
            <div className={cn("grid", milestone.imageUrl ? "lg:grid-cols-[0.78fr_1.22fr]" : "")}>
              {milestone.imageUrl ? (
                <Image
                  src={milestone.imageUrl}
                  alt={milestone.title}
                  width={1200}
                  height={900}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="h-full min-h-[18rem] w-full object-cover object-top"
                />
              ) : null}
              <div className="relative p-6 sm:p-8 lg:p-10">
                <div className="absolute right-6 top-4 font-display text-6xl leading-none text-[color:var(--accent)]/18 sm:text-7xl">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div className="relative max-w-2xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">
                    {milestone.shortLabel ?? `Chapter ${index + 1}`}
                  </p>
                  <h3 className="mt-4 font-display text-4xl text-[color:var(--text)] sm:text-5xl">{milestone.title}</h3>
                  <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[color:var(--accent)]/10 px-4 py-2 text-sm font-medium text-[color:var(--primary)]">
                    <Heart className="h-4 w-4" />
                    {milestone.eventDateLabel}
                  </p>
                  <p className="mt-5 text-sm leading-8 text-[color:var(--muted)] sm:text-base">{milestone.description}</p>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {hiddenCount > 0 && slug ? (
        <SeeAllLink
          href={`/${slug}/story` as Route}
          label={`See all ${milestones.length} milestones`}
        />
      ) : null}
    </section>
  );
}

export function EventsSection({
  events,
  slug,
  condensed = false,
}: {
  events: SiteSnapshot["events"];
  slug: string;
  condensed?: boolean;
}) {
  const items = condensed ? events.slice(0, 3) : events;
  const hiddenCount = events.length - items.length;

  if (!items.length) {
    return <EmptyState title="Events coming soon" description="Event details will be shared here soon." />;
  }

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Event Details"
        title="Every celebration, clearly planned and beautifully presented."
        description="Each event includes timing, location, dress code, guidance, and invitation rules."
      />
      <StaggerGroup className="mt-10 grid gap-6 lg:grid-cols-2">
        {items.map((event, index) => (
          <StaggerItem
            key={event.id}
            // The ROW index, not the card index. The first card spans both
            // columns, so cards 1 and 2 share a row and must arrive together;
            // feeding the card index instead would leave the last card of a
            // long list several screens behind the first.
            index={index === 0 ? 0 : Math.floor((index + 1) / 2)}
            className={index === 0 ? "lg:col-span-2" : undefined}
          >
          <Card
            className={cn(
              "h-full overflow-hidden p-0",
            )}
          >
            <div
              className={cn(
                "grid items-start",
                index === 0 ? "lg:grid-cols-[1.05fr_0.95fr]" : "",
              )}
            >
              <div className="relative">
                {event.imageUrl ? (
                  <Image
                    src={event.imageUrl}
                    alt={event.title}
                    width={1400}
                    height={920}
                    sizes={index === 0 ? "(max-width: 1024px) 100vw, 55vw" : "(max-width: 1024px) 100vw, 50vw"}
                    // Aspect ratio (not h-full) prevents the image from being
                    // stretched to match a tall right-column text block and
                    // then over-zoomed by object-cover. object-top keeps faces
                    // (which live at the top of wedding photos) in frame even
                    // when there's some vertical cropping.
                    className={cn(
                      "w-full object-cover object-top",
                      index === 0 ? "aspect-[5/4]" : "h-64",
                    )}
                  />
                ) : (
                  <div
                    className={cn(
                      "bg-hero-mesh",
                      index === 0 ? "aspect-[5/4]" : "h-64",
                    )}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 flex flex-wrap gap-2">
                  {/* A SURFACE CHIP, because this sits over a photograph the
                      product cannot see. Badge's default is an --accent/10
                      ground — effectively transparent — carrying --primary ink,
                      which was illegible over a light upload on
                      classic-elegant, temple-gold and marigold-festive. Its
                      sibling below already solved it; both now arrive in the
                      template's own material and ink, so no literal colour and
                      no per-template branch is needed.

                      THE RING IS THE ONLY THING SEPARATING THESE TWO NOW. Both
                      chips had to end up in the same material and the same ink
                      to be legible over an unknown photograph, which left
                      "FRIDAY" and "ALL GUESTS" as identical pills with no
                      hierarchy between date and audience. The ring restores it
                      without touching either glyph colour, so the measured
                      contrast floor is unchanged.

                      color-mix, NOT `ring-[color:var(--accent)]/30`. Tailwind 3
                      cannot fold an opacity modifier into an arbitrary var()
                      colour: it drops the utility and `--tw-ring-color` falls
                      back to the default #3b82f680, so the modifier form puts
                      a BLUE ring on all sixteen palettes. Measured, not
                      guessed - it is what the hero pills above were doing. */}
                  <Badge className="panel-solid text-[color:var(--text)] ring-1 ring-[color:color-mix(in_srgb,var(--accent)_30%,transparent)]">
                    {event.dayLabel}
                  </Badge>
                  <Badge className="panel-solid text-[color:var(--text)]">
                    {formatEnumLabel(event.audience, "ALL GUESTS")}
                  </Badge>
                </div>
              </div>

              <div className="space-y-5 p-6 sm:p-8">
                <div>
                  <h3 className="font-display text-4xl text-[color:var(--text)]">{event.title}</h3>
                  {event.subtitle ? <p className="mt-3 text-base text-[color:var(--muted)]">{event.subtitle}</p> : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={glassPanel("px-4 py-4")}>
                    <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">When</p>
                    <p className="mt-3 font-semibold text-[color:var(--text)]">{formatDate(event.startDateTime)}</p>
                    <p className="mt-1 text-sm text-[color:var(--muted)]">{formatTimeRange(event.startDateTime, event.endDateTime)}</p>
                  </div>
                  <div className={glassPanel("px-4 py-4")}>
                    <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">Where</p>
                    <p className="mt-3 font-semibold text-[color:var(--text)]">{event.locationName}</p>
                    <p className="mt-1 text-sm text-[color:var(--muted)]">{event.fullAddress}</p>
                  </div>
                </div>

                <p className="text-sm leading-8 text-[color:var(--muted)]">{event.description}</p>

                {event.dressCode ? (
                  <div className="rounded-[calc(var(--radius)-0.45rem)] bg-[color:var(--accent)]/10 px-5 py-4 text-sm text-[color:var(--text)]">
                    <span className="font-semibold text-[color:var(--primary)]">Dress code:</span> {event.dressCode}
                  </div>
                ) : null}

                {event.notes ? <p className="text-sm leading-7 text-[color:var(--muted)]">{event.notes}</p> : null}

                {event.contactName ? (
                  <p className="text-sm text-[color:var(--muted)]">
                    Contact: <span className="font-semibold text-[color:var(--text)]">{event.contactName}</span>
                    {event.contactPhone ? ` · ${event.contactPhone}` : ""}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-3">
                  {event.googleMapsUrl ? (
                    <Button asChild variant="outline" size="sm">
                      <a href={event.googleMapsUrl} target="_blank" rel="noreferrer">
                        View Map
                      </a>
                    </Button>
                  ) : null}
                  <Button asChild size="sm">
                    <Link href={`/${slug}/rsvp` as Route}>RSVP to this event</Link>
                  </Button>
                </div>
              </div>
            </div>
          </Card>
          </StaggerItem>
        ))}
      </StaggerGroup>
      {hiddenCount > 0 ? (
        <SeeAllLink href={`/${slug}/events` as Route} label={`See all ${events.length} events`} />
      ) : null}
    </section>
  );
}

export function ScheduleSection({ items }: { items: SiteSnapshot["scheduleItems"] }) {
  if (!items.length) {
    return <EmptyState title="Schedule coming soon" description="The day-by-day itinerary will appear here once published." />;
  }

  const grouped = groupBy(items, (item) => item.dayLabel);

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Itinerary"
        title="A guest-friendly schedule for every day and every event."
        description="Everything you need to stay in step, from the first event of the day to the final farewell."
      />
      <div className="mt-10 grid gap-6">
        {Object.entries(grouped).map(([day, entries]) => (
          <Card key={day} className="overflow-hidden p-0">
            <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[0.34fr_0.66fr]">
              <div className="rounded-[calc(var(--radius)-0.45rem)] bg-[color:var(--accent)]/10 p-5">
                <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--primary)]">Day overview</p>
                <h3 className="mt-4 font-display text-4xl text-[color:var(--text)]">{day}</h3>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                  {entries.length} scheduled {entries.length === 1 ? "moment" : "moments"}. Keep this handy throughout the day.
                </p>
              </div>
              <div className="space-y-4">
                {entries.map((item) => (
                  <div
                    key={item.id}
                    className="panel-soft grid gap-4 rounded-[calc(var(--radius)-0.55rem)] border border-[color:var(--accent)]/12 px-5 py-5 sm:grid-cols-[9rem_1fr]"
                  >
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--muted)]">{item.category}</p>
                      <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[color:var(--primary)]">
                        <Clock3 className="h-4 w-4" />
                        {formatTimeRange(item.startDateTime, item.endDateTime)}
                      </p>
                    </div>
                    <div>
                      <h4 className="font-display text-3xl text-[color:var(--text)]">{item.title}</h4>
                      {item.locationName ? (
                        <p className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-[color:var(--primary)]">
                          <MapPin className="h-4 w-4" />
                          {item.locationName}
                        </p>
                      ) : null}
                      {item.description ? <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.description}</p> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function TidbitsSection({ items }: { items: SiteSnapshot["tidbits"] }) {
  if (!items.length) {
    return <EmptyState title="Tidbits coming soon" description="Helpful details and couple favourites will appear here soon." />;
  }

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Tidbits"
        title="Helpful details, traditions, and favourite little things."
        description="Little details, favourite things, and everything worth knowing before you celebrate with us."
      />
      <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <Card key={item.id} className="relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[color:var(--accent)] to-[color:var(--primary)]" />
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">{item.category}</p>
            <h3 className="mt-5 font-display text-4xl text-[color:var(--text)]">{item.title}</h3>
            <p className="mt-4 text-sm leading-8 text-[color:var(--muted)]">{item.body}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function DressCodeSection({ guides }: { guides: SiteSnapshot["dressCodeGuides"] }) {
  if (!guides.length) {
    return <EmptyState title="Dress code coming soon" description="Styling guidance for each event will be shared here." />;
  }

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Dress Code"
        title="Styling guidance by event, with colour inspiration."
        description="Colour palettes and styling cues to help you feel perfectly dressed for each part of the celebration."
      />
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {guides.map((guide) => (
          <Card key={guide.id} className="overflow-hidden p-0">
            <div className="grid lg:grid-cols-[0.48fr_0.52fr]">
              {guide.inspirationImage ? (
                <Image
                  src={guide.inspirationImage}
                  alt={guide.title}
                  width={1200}
                  height={960}
                  sizes="(max-width: 1024px) 100vw, 25vw"
                  className="h-full min-h-[18rem] w-full object-cover object-top"
                />
              ) : (
                <div className="min-h-[18rem] bg-hero-mesh" />
              )}
              <div className="space-y-5 p-6 sm:p-8">
                {guide.eventTitle ? <Badge>{guide.eventTitle}</Badge> : null}
                <h3 className="font-display text-4xl text-[color:var(--text)]">{guide.title}</h3>
                <p className="text-sm leading-8 text-[color:var(--muted)]">{guide.guidance}</p>
                {guide.palette.length ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    {guide.palette.map((color) => (
                      // Guests just need to see the colour — the hex is kept
                      // as a hover tooltip (title) for anyone curious, not as
                      // on-screen text.
                      <span
                        key={color}
                        title={color}
                        aria-label={`Palette colour ${color}`}
                        className="h-9 w-9 rounded-full border border-black/10 shadow-sm ring-2 ring-white/70"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function ExperienceSection({
  items,
  faqItems,
}: {
  items: SiteSnapshot["travelGuideItems"];
  faqItems: SiteSnapshot["faqItems"];
}) {
  if (!items.length && !faqItems.length) {
    return <EmptyState title="Guest experience coming soon" description="Travel tips, FAQs, and guest guidance will appear here." />;
  }

  const grouped = groupBy(items, (item) => item.category);

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Guest Experience"
        title="Travel, stay, move around, and feel looked after."
        description="Everything you need before you arrive: where to stay, how to get around, and what to expect."
      />
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
        {/* min-w-0: grid items default to min-width:auto and refuse to shrink
            below their content, which overflowed narrow phones. */}
        <div className="min-w-0 space-y-6">
          {Object.entries(grouped).map(([category, entries]) => (
            <Card key={category} className="overflow-hidden p-0">
              <div className="border-b border-[color:var(--accent)]/12 bg-[color:var(--accent)]/8 px-6 py-5 sm:px-8">
                <h3 className="font-display text-4xl text-[color:var(--text)]">
                  {formatEnumLabel(category, "Guest Guide")}
                </h3>
              </div>
              <div className="grid gap-4 p-6 sm:p-8">
                {entries.map((item) => (
                  <div
                    key={item.id}
                    className="panel-soft rounded-[calc(var(--radius)-0.55rem)] border border-[color:var(--accent)]/12 px-5 py-5"
                  >
                    <h4 className="text-lg font-semibold text-[color:var(--text)]">{item.title}</h4>
                    <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.description}</p>
                    {item.url ? (
                      <Button asChild variant="outline" size="sm" className="mt-4">
                        <a href={item.url} target="_blank" rel="noreferrer">
                          Learn more
                        </a>
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <div className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:self-start">
          <Card className="overflow-hidden p-0">
            <div className="border-b border-[color:var(--accent)]/12 bg-[color:var(--accent)]/8 px-6 py-5 sm:px-8">
              <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--primary)]">FAQ</p>
              <h3 className="mt-3 font-display text-4xl text-[color:var(--text)]">Questions guests actually ask</h3>
            </div>
            <div className="divide-y divide-[color:var(--accent)]/10 px-6 py-2 sm:px-8">
              {faqItems.map((item) => (
                <details key={item.id} className="group py-4">
                  <summary className="cursor-pointer list-none font-medium text-[color:var(--text)]">
                    {item.question}
                  </summary>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.answer}</p>
                </details>
              ))}
            </div>
          </Card>

        </div>
      </div>
    </section>
  );
}

export function GallerySection({
  assets,
  slug,
  condensed = false,
}: {
  assets: SiteSnapshot["mediaAssets"];
  slug?: string;
  condensed?: boolean;
}) {
  const gallery = assets.filter((asset) => asset.category === "GALLERY");
  // The spotlight is cinematic — too few frames feel awkward, but capping
  // condensed at 8 keeps the homepage scan-friendly.
  const items = condensed ? gallery.slice(0, 8) : gallery;
  const hiddenCount = gallery.length - items.length;

  if (!items.length) {
    return <EmptyState title="Gallery is empty" description="Images will appear here once media has been added." />;
  }

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Gallery"
        title="A cinematic editorial spotlight, one frame at a time."
        description="Tap, swipe, or use arrow keys to move through the highlights."
      />
      <div className="mt-10">
        <GallerySpotlight
          assets={items.map((asset) => ({
            id: asset.id,
            url: asset.url,
            title: asset.title,
            caption: asset.caption,
            altText: asset.altText,
          }))}
        />
      </div>
      {hiddenCount > 0 && slug ? (
        <SeeAllLink
          href={`/${slug}/gallery` as Route}
          label={`See all ${gallery.length} photos`}
        />
      ) : null}
    </section>
  );
}

const registryCategoryLabels: Record<string, string> = {
  REGISTRY: "Registry",
  EXPERIENCE: "Experience",
  CHARITY: "Charity",
  OTHER: "Gift",
};

export function RegistrySection({
  links,
  condensed = false,
}: {
  links: SiteSnapshot["registryLinks"];
  condensed?: boolean;
}) {
  if (!links.length) {
    // On the homepage stay silent when there's nothing to show — a "registry
    // coming soon" placeholder solicits gifts the couple can't yet receive.
    if (condensed) return null;
    return (
      <EmptyState
        title="Registry coming soon"
        description="The couple will share their gift registry links here soon."
      />
    );
  }

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Registry"
        title="A few places the couple would love a gift from."
        description="Your presence is the real gift. If you'd still like to mark the occasion, these are the couple's chosen registries."
      />
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {links.map((link) => (
          <Card key={link.id} className="flex flex-col gap-4 p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[color:var(--primary)]">
                <Gift className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-[0.18em]">
                  {registryCategoryLabels[link.category] ?? "Gift"}
                </span>
              </span>
            </div>
            <h3 className="font-display text-3xl leading-snug text-[color:var(--text)]">{link.label}</h3>
            {link.note ? (
              <p className="text-sm leading-7 text-[color:var(--muted)]">{link.note}</p>
            ) : null}
            <a
              href={link.url}
              target="_blank"
              // nofollow: these are outbound commercial links the couple chose.
              rel="noopener noreferrer nofollow"
              className="mt-auto inline-flex w-fit items-center gap-1 text-sm font-semibold text-[color:var(--primary)] transition hover:text-[color:var(--accent)]"
            >
              Open registry
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function VideoSection({ videos }: { videos: SiteSnapshot["embeddedVideos"] }) {
  if (!videos.length) {
    return <EmptyState title="Videos coming soon" description="Validated YouTube embeds will appear here once added." />;
  }

  return (
    <section className="section-shell mt-24">
      <SectionHeading
        eyebrow="Videos"
        title="From invitation teasers to full ceremony highlights."
        description="Invitation teasers, ceremony highlights, and behind-the-scenes moments from the celebration."
      />
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {videos.map((video) => (
          <Card key={video.id} className="overflow-hidden p-0">
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={getYoutubeEmbedUrl(video.youtubeId)}
                title={video.title}
                loading="lazy"
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/28 to-transparent" />
            </div>
            <div className="flex flex-col gap-4 p-6 sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-[color:var(--primary)]">
                  <PlayCircle className="h-4 w-4" />
                  <span className="text-sm font-medium">{video.typeLabel}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-sm text-[color:var(--muted)]">
                  Watch
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <h3 className="font-display text-4xl text-[color:var(--text)]">{video.title}</h3>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
