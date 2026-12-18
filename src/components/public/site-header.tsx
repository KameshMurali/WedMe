"use client";

import { useEffect, useRef, useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LinkPendingSpinner } from "@/components/ui/link-pending-spinner";
import { findTemplateByKey } from "@/lib/template-registry";
import { cn, formatDate } from "@/lib/utils";

type NavItem = { href: string; label: string; sectionType?: string };

function getNavLinkClasses(
  active: boolean,
  variant: ReturnType<typeof findTemplateByKey>["navigationVariant"],
  isDark: boolean,
) {
  if (variant === "underline") {
    return cn(
      "rounded-full px-4 py-2.5 text-sm transition",
      active
        // Same solid-white-pill trap as the default variant below: on a dark
        // palette --text is near-white and would vanish on it.
        ? isDark
          ? "bg-white text-[color:var(--background)] shadow-sm ring-1 ring-black/10"
          : "bg-white text-[color:var(--text)] shadow-sm ring-1 ring-black/10"
        : "text-[color:var(--text)] opacity-80 hover:opacity-100",
    );
  }

  if (variant === "ghost") {
    return cn(
      "rounded-full px-4 py-2.5 text-sm transition",
      active
        ? "bg-[color:var(--text)] text-[color:var(--background)]"
        : "text-[color:var(--text)] opacity-80 hover:bg-black/5 hover:opacity-100",
    );
  }

  return cn(
    "rounded-full px-4 py-2.5 text-sm transition",
    active
      // The active pill background is solid white in both themes. On dark
      // templates --text is near-white, so pairing it with a white pill makes
      // the label invisible (~1:1 contrast) — use the dark --background as ink
      // there instead so the current section stays readable.
      ? isDark
        ? "bg-white text-[color:var(--background)] shadow-sm ring-1 ring-black/5"
        : "bg-white text-[color:var(--text)] shadow-sm ring-1 ring-black/5"
      : "text-[color:var(--text)] opacity-80 hover:bg-[color:var(--surface)] hover:opacity-100",
  );
}

// The header is sticky and translucent, so a dark hero photo or image card can
// scroll underneath it at any moment. Nothing can know in advance what will be
// back there, so the panel carries its own near-opaque surface
// (.site-header-surface) instead of borrowing contrast from the backdrop.
//
// The border and shadow used to be a switch over template keys that named three
// of the sixteen, leaving thirteen on a warm default. They now come from
// --border and --elevation, which .theme-scope derives from the template's own
// --primary and re-derives again for a dark tone.
// The rail sits on the panel above, so it only has to lift the links off that
// surface — it never has to fight the page behind. /10 and /75 are on the
// opacity scale; the /8 and /76 used before were not, and never rendered.
function getNavRailClasses(isDark: boolean) {
  return isDark
    ? "panel-faint ring-1 ring-white/10 backdrop-blur"
    : "panel-soft ring-1 ring-black/5 shadow-sm backdrop-blur";
}

export function SiteHeader({
  templateKey,
  coupleNames,
  weddingDate,
  locationSummary,
  slug,
  visibleNavItems,
  activeHref,
  showBackToPlatformHome,
  isDark,
}: {
  templateKey: string;
  coupleNames: string;
  weddingDate: string;
  locationSummary: string | null;
  slug: string;
  visibleNavItems: NavItem[];
  activeHref?: string;
  showBackToPlatformHome: boolean;
  isDark: boolean;
}) {
  const template = findTemplateByKey(templateKey);

  // Keep the active section's pill centered in the swipe-scrolled nav rail so
  // guests always land on where they are (and see there's more to scroll),
  // instead of a random slice of the tail. Mirrors the dashboard mobile nav.
  const pillRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  useEffect(() => {
    if (!activeHref) return;
    pillRefs.current[activeHref]?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "auto",
    });
  }, [activeHref]);

  // On mobile the full header is tall; once the guest scrolls past it we
  // collapse to a slim pinned bar (compact name + nav) so it stops covering
  // the screen. Desktop always renders the full header (lg: overrides below).
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setCollapsed(window.scrollY > 72));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    // SLIM AND SEE-THROUGH. This header used to stand ~215px tall at the top
    // of every page - a second hero carrying the date, the place and an icon
    // tile above the nav - and as a sticky bar it covered a fifth of the
    // screen for the whole visit. The date and place now live in the hero,
    // where they are the invitation's own words, so the bar keeps only what a
    // guest navigates by: the couple's names, the sections and the reply.
    //
    // It is a frosted strip rather than a solid panel. Everything inside uses
    // --text, never --muted, because whatever scrolls underneath shows through
    // and the softer ink would not hold up over a photograph.
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div
          data-collapsed={collapsed ? "true" : "false"}
          className={cn(
            "site-header-surface group relative overflow-hidden rounded-full border text-[color:var(--text)] transition-[background-color,box-shadow] duration-300",
            showBackToPlatformHome ? "rounded-[1.75rem]" : null,
          )}
        >
          {/* Demo-site chrome only: showBackToPlatformHome is
              `slug === "kammonbeginnings"` (site-shell.tsx), so none of this
              ever renders on a real couple's wedding site. It folds away once
              the guest scrolls, so the demo gets the same slim bar. */}
          {showBackToPlatformHome ? (
            <div className="relative flex items-center gap-2 border-b border-[color:var(--border)] px-4 py-1.5 group-data-[collapsed=true]:hidden sm:px-5">
              <Link
                href="/"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium text-[color:var(--text)] transition hover:opacity-80"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </Link>
              <Link
                href="/register"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent bg-[color:var(--primary)] px-3 py-0.5 text-xs font-semibold text-[color:var(--primary-ink,#fff)] transition hover:opacity-90"
              >
                Make your own free
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : null}
          <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-5 lg:flex-nowrap">
            <Link
              href={`/${slug}` as Route}
              className="min-w-0 flex-1 truncate font-display text-xl leading-tight text-[color:var(--text)] lg:w-auto lg:flex-none"
              title={`${coupleNames}, ${formatDate(weddingDate)}${locationSummary ? `, ${locationSummary}` : ""}`}
            >
              {coupleNames}
            </Link>

            {/* Nav: its own full-width row on a phone (swipe-scrolled, scrollbar
                hidden), inline and centred on a laptop. */}
            <nav
              aria-label="Wedding site sections"
              className="no-scrollbar order-last w-full overflow-x-auto [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)] [-webkit-mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)] lg:order-none lg:w-auto lg:flex-1 lg:[mask-image:none] lg:[-webkit-mask-image:none]"
            >
              <div className="flex min-w-max justify-center">
                <div className={cn("flex items-center gap-0.5 rounded-full p-0.5", getNavRailClasses(isDark))}>
                  {visibleNavItems.map((item) => {
                    const href = `/${slug}${item.href}` as Route;
                    const active = activeHref === href || (item.href === "" && activeHref === `/${slug}`);

                    return (
                      <Link
                        key={item.href || "home"}
                        ref={(el) => {
                          pillRefs.current[href] = el;
                        }}
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "inline-flex items-center gap-2",
                          getNavLinkClasses(active, template.navigationVariant, isDark),
                          "px-3.5 py-1.5 text-[13px]",
                        )}
                      >
                        {item.label}
                        <LinkPendingSpinner />
                      </Link>
                    );
                  })}
                </div>
              </div>
            </nav>

            {/* The visibility pill used to render here. It told a guest
                "Password Protected" on a site they were reading without a
                password; visibility is an owner setting and lives in the
                dashboard. */}
            <Button asChild size="sm" className="shrink-0">
              <Link href={`/${slug}/rsvp` as Route}>Reply to Invite</Link>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
