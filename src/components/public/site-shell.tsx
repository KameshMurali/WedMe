import type { Route } from "next";
import Link from "next/link";

import { ShapeClip } from "@/components/public/hero-shapes";
import { SiteActivityTracker } from "@/components/public/site-activity-tracker";
import { GuestBar, SiteHeader } from "@/components/public/site-header";
import { isDarkColor } from "@/lib/color";
import { findTemplateByKey } from "@/lib/template-registry";
import { formatFullDay, formatShortDay } from "@/lib/wedding-format";
import { guestPages, visibleSections } from "@/lib/wedding-sections";
import { siteStyle } from "@/lib/wedding-theme";
import type { SiteSnapshot } from "@/types";

/**
 * Everything around a wedding page: the palette, the header, the reply bar and
 * the footer. Styled in app/wedding-site.css.
 *
 * `embedded` is for the places that show a wedding inside another page (a
 * design's own page, the dashboard preview). Nothing sticks to the screen
 * there, nothing is counted as a guest's visit, and no reply bar covers the
 * page around it.
 */
export function SiteShell({
  snapshot,
  activeHref,
  embedded = false,
  children,
}: {
  snapshot: SiteSnapshot;
  activeHref?: string;
  embedded?: boolean;
  children: React.ReactNode;
}) {
  const template = findTemplateByKey(snapshot.theme.templateKey);
  const { site, theme } = snapshot;
  const base = `/${site.slug}`;
  const pages = guestPages(snapshot);
  const show = visibleSections(snapshot);
  const isDemo = site.slug === "kammonbeginnings";
  const isRsvpPage = activeHref === `${base}/rsvp`;

  return (
    <div
      style={siteStyle(theme)}
      // theme-scope derives --border and --elevation from this element's own
      // --primary; the data attributes let CSS follow the couple's choices
      // without a prop on every component.
      className="theme-scope ws"
      data-tone={isDarkColor(theme.backgroundColor) ? "dark" : "light"}
      data-shadow={theme.shadowStyle}
      data-button={theme.buttonVariant}
      data-face={theme.headingFontKey}
      data-chrome={template.chromeStyle}
      data-hero-variant={template.heroVariant}
      data-embedded={embedded}
      data-shape={template.hero.shape}
      data-border={template.body.border}
      data-festivities={template.body.festivities}
      data-dyes={template.body.dyes}
    >
      {template.hero.shape ? <ShapeClip shape={template.hero.shape} /> : null}
      {embedded ? null : (
        <a href="#content" className="ws-skip">
          Skip to the page
        </a>
      )}
      {embedded ? null : <SiteActivityTracker slug={site.slug} />}
      {isDemo && !embedded ? (
        <p className="ws-demo">
          This is a sample wedding. <Link href="/register">Make your own</Link>
        </p>
      ) : null}
      <SiteHeader
        coupleNames={site.coupleNames}
        headingFontKey={theme.headingFontKey}
        base={base}
        pages={pages}
        activeHref={activeHref}
        canReply={show.rsvp}
      />
      {snapshot.ownerPreview && !embedded ? (
        <p className="ws-draft">
          You&apos;re looking at your unpublished draft. Guests can open this address once you publish it from
          Settings.
        </p>
      ) : null}

      {/* A page has one <main>. Embedded, the page around this one has it. */}
      {embedded ? <div id="content">{children}</div> : <main id="content">{children}</main>}

      <footer className="ws-footer ws-deep ws-woven">
        <div className="ws-wrap">
          <p className="ws-footer-names">{site.coupleNames}</p>
          <p>{formatFullDay(site.weddingDate)}</p>
          {site.locationSummary ? <p>{site.locationSummary}</p> : null}
          {pages.length ? (
            <nav aria-label="All pages">
              <ul>
                {pages.map((page) => (
                  <li key={page.href}>
                    <Link href={`${base}${page.href}` as Route}>{page.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </footer>
      {!embedded && show.rsvp && !isRsvpPage ? (
        <GuestBar href={`${base}/rsvp`} day={formatShortDay(site.weddingDate)} names={site.coupleNames} />
      ) : null}
    </div>
  );
}
