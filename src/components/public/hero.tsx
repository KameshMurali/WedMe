import type { Route } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";

import { Air } from "@/components/public/air";
import { DaysToGo } from "@/components/public/days-to-go";
import { Bower, Garland, Lattice, MoonGate, PaintedArch, Pearls, RiceKolam, RoseWindow, Swag, Toran } from "@/components/public/garland";
import { HeroMedia } from "@/components/public/hero-media";
import { ShapeOutline } from "@/components/public/hero-shapes";
import { InvitationCover } from "@/components/public/invitation-cover";
import { KOLAM_DOTS, KOLAM_PATH } from "@/components/public/kolam-path";
import { OpeningArt } from "@/components/public/opening-art";
import { airFalls, LIVING_SCENES, motionFor } from "@/lib/template-motion";
import { findTemplateByKey, type HeroLayout } from "@/lib/template-registry";
import { formatFullDay, initialsOf, splitNames, textWidthInEms } from "@/lib/wedding-format";
import { visibleSections } from "@/lib/wedding-sections";
import { isBower, suiteFor } from "@/lib/wedding-suite";
import { heroStyle } from "@/lib/wedding-theme";
import type { SiteSnapshot } from "@/types";

// How wide the picture is drawn, so a phone is never sent a desktop photograph.
const PHOTO_SIZES: Record<HeroLayout, string> = {
  threshold: "(min-width: 900px) 560px, 80vw",
  plate: "(min-width: 900px) 600px, 90vw",
  // Wider than its box: a landscape photograph is cropped to a near square here,
  // so it is drawn at about one and a half times the width that shows.
  edge: "(min-width: 900px) 90vw, 150vw",
  field: "100vw",
  horizon: "100vw",
  canopy: "100vw",
  night: "100vw",
};

/** True when the couple have given a picture of their own to open with. */
export function hasOwnHeroMedia(snapshot: SiteSnapshot) {
  return Boolean(snapshot.site.heroImageUrl || snapshot.site.heroVideoUrl);
}

/**
 * The opening screen.
 *
 * Every design holds the same four things in the same order: who, when, where,
 * and how to reply. What differs is the shape the photograph takes and the
 * ground the words stand on (see `hero` in the template registry). The couple's
 * own film or photograph always wins the photo's place; the design's picture
 * only holds it until then.
 */
export function HeroSection({ snapshot, cover }: { snapshot: SiteSnapshot; cover?: "page" | "stage" }) {
  const { site, theme } = snapshot;
  const { hero } = findTemplateByKey(theme.templateKey);
  const { opening, air } = motionFor(theme.templateKey);
  const names = splitNames(site);
  const show = visibleSections(snapshot);
  const own = hasOwnHeroMedia(snapshot);
  const base = `/${site.slug}`;
  const now = new Date();
  const suite = suiteFor(snapshot);

  const first = textWidthInEms(names.first, theme.headingFontKey);
  const second = names.second ? textWidthInEms(names.second, theme.headingFontKey) : 0;
  const joiner = names.joiner ? textWidthInEms(names.joiner, theme.headingFontKey) * 0.42 + 0.7 : 0;
  const style = {
    ...heroStyle(hero.ground, theme),
    "--names-ems": Math.max(first, second).toFixed(2),
    "--line-ems": (first + joiner + second).toFixed(2),
  } as CSSProperties;

  return (
    <section
      className="ws-hero"
      data-layout={hero.layout}
      data-ground={hero.ground}
      data-shape={hero.shape}
      data-figure={hero.figure}
      data-edge={hero.edge}
      data-own={own}
      style={style}
    >
      {cover ? (
        <InvitationCover slug={site.slug} initials={initialsOf(site.coupleNames)} kind={opening} mode={cover}>
          <OpeningArt kind={opening} />
        </InvitationCover>
      ) : null}
      {suite?.kind === "garland" ? <Garland corners={["top-left", "top-right"]} /> : null}
      {suite?.kind === "toran" ? <Toran /> : null}
      {suite?.kind === "pearls" ? <Pearls /> : null}
      {suite?.kind === "tracery" ? <RoseWindow /> : null}
      {isBower(suite) ? <Bower /> : null}
      {suite?.kind === "kolam" ? (
        <>
          <RiceKolam />
          <Swag />
        </>
      ) : null}
      <div className="ws-hero-inner">
        <div className="ws-hero-photo">
          {suite?.kind === "lattice" ? <Lattice /> : null}
          <div className="ws-hero-frame">
            <HeroMedia
              src={site.heroImageUrl ?? hero.photo}
              alt={site.heroImageUrl ? site.coupleNames : ""}
              focus={site.heroImageUrl ? "50% 30%" : hero.focus}
              // The mandap fills an upright phone, so most of its width is out of sight.
              sizes={
                suite?.kind === "toran" && !own
                  ? "(min-width: 900px) 100vw, 250vw"
                  : suite?.kind === "fresco"
                    ? // An upright doorway, and most photographs are not.
                      "(min-width: 900px) 64vw, 140vw"
                    : PHOTO_SIZES[hero.layout]
              }
              videoUrl={site.heroVideoUrl}
              // Only the design's own picture. A couple's photograph has people in it.
              scene={own ? undefined : LIVING_SCENES[hero.photo]}
            />
            {airFalls(air) ? null : <Air kind={air} />}
          </div>
          {suite?.kind === "moongate" ? <MoonGate /> : null}
          {suite?.kind === "fresco" ? <PaintedArch /> : hero.shape && suite?.kind !== "moongate" ? <ShapeOutline shape={hero.shape} /> : null}
          {snapshot.ownerPreview && !own ? (
            <p className="ws-owner-hint">Only you see this: add your own photo in Settings.</p>
          ) : null}
        </div>
        <div className="ws-hero-words">
          {hero.figure === "kolam" ? <DrawnKolam /> : null}
          <h1 className="ws-names">
            <span>{names.first}</span>
            {names.second ? (
              <>
                {" "}
                <small>{names.joiner}</small> <span>{names.second}</span>
              </>
            ) : null}
          </h1>
          <div className="ws-hero-facts">
            <p className="ws-hero-when">
              <span>{formatFullDay(site.weddingDate) ?? "Date to be announced"}</span>
              {site.locationSummary ? <span>{site.locationSummary}</span> : null}
            </p>
            <DaysToGo
              className="ws-hero-count"
              weddingDate={site.weddingDate}
              renderedOn={{ year: now.getUTCFullYear(), month: now.getUTCMonth() + 1, day: now.getUTCDate() }}
            />
            <div className="ws-hero-actions">
              {show.rsvp ? (
                <Link href={`${base}/rsvp` as Route} className="ws-btn ws-btn-hero">
                  RSVP
                </Link>
              ) : null}
              {show.events ? (
                <Link href={`${base}/events` as Route} className="ws-link">
                  See the celebrations
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      {airFalls(air) ? <Air kind={air} /> : null}
    </section>
  );
}

// A pulli kolam, drawn dot by dot and then in one line: the order a person
// draws one at a doorstep. Complete at rest, so it is never seen half made.
function DrawnKolam() {
  return (
    <svg className="ws-kolam" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      {KOLAM_DOTS.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2" />
      ))}
      <path d={KOLAM_PATH} pathLength={1} />
    </svg>
  );
}
