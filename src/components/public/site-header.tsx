"use client";

import type { Route } from "next";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LinkPendingSpinner } from "@/components/ui/link-pending-spinner";
import { initialsOf, textWidthInEms } from "@/lib/wedding-format";
import type { GuestPage } from "@/lib/wedding-sections";

// How many links sit in the bar itself on a laptop. The rest are under "More",
// so the bar stays one line however many sections a couple use.
const INLINE_PAGES = 5;

// One row, on every screen: whose wedding this is, where a guest can go, and
// the reply. The names shrink to initials in CSS when the row is too narrow for
// them; they are never cut off with dots.
//
// The menus are <details>, so they open without JavaScript. The script here
// only adds the manners: close on a choice, on Escape and on a tap elsewhere.
export function SiteHeader({
  coupleNames,
  headingFontKey,
  base,
  pages,
  activeHref,
  canReply,
}: {
  coupleNames: string;
  headingFontKey: string;
  base: string;
  pages: GuestPage[];
  activeHref?: string;
  canReply: boolean;
}) {
  const headerRef = useRef<HTMLElement>(null);
  const inline = pages.length <= INLINE_PAGES + 1 ? pages : pages.slice(0, INLINE_PAGES);
  const more = pages.slice(inline.length);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const open = () => header.querySelectorAll<HTMLDetailsElement>("details[open]");
    const closeAll = () => open().forEach((menu) => (menu.open = false));
    const onPointer = (event: PointerEvent) =>
      open().forEach((menu) => {
        if (!menu.contains(event.target as Node)) menu.open = false;
      });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const menu = open()[0];
      closeAll();
      menu?.querySelector("summary")?.focus();
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest("details a")) closeAll();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    header.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      header.removeEventListener("click", onClick);
    };
  }, []);

  const link = (page: GuestPage) => (
    <li key={page.href}>
      <Link href={`${base}${page.href}` as Route} aria-current={activeHref === `${base}${page.href}` ? "page" : undefined}>
        {page.label}
        <LinkPendingSpinner />
      </Link>
    </li>
  );

  return (
    <header className="ws-header" ref={headerRef}>
      <div className="ws-header-row">
        <Link
          href={base as Route}
          className="ws-header-names"
          aria-label={`${coupleNames}, home`}
          style={{ "--names-w": textWidthInEms(coupleNames, headingFontKey).toFixed(1) } as React.CSSProperties}
        >
          <span className="ws-header-full">{coupleNames}</span>
          <span className="ws-header-short">{initialsOf(coupleNames)}</span>
        </Link>
        {pages.length ? (
          <nav className="ws-nav" aria-label="Pages">
            <ul>
              {inline.map(link)}
              {more.length ? (
                <li>
                  <details className="ws-more">
                    <summary>More</summary>
                    <ul>{more.map(link)}</ul>
                  </details>
                </li>
              ) : null}
            </ul>
          </nav>
        ) : null}
        {canReply ? (
          <Link href={`${base}/rsvp` as Route} className="ws-btn ws-btn-small ws-header-reply">
            RSVP
          </Link>
        ) : null}
        {pages.length ? (
          <details className="ws-menu">
            <summary>
              <Menu aria-hidden="true" className="ws-menu-open" />
              <X aria-hidden="true" className="ws-menu-close" />
              <span className="sr-only">Menu</span>
            </summary>
            <nav aria-label="Menu">
              <ul>
                <li>
                  <Link href={base as Route} aria-current={activeHref === base ? "page" : undefined}>
                    Home
                  </Link>
                </li>
                {pages.map(link)}
                {canReply ? link({ href: "/rsvp", label: "RSVP" }) : null}
              </ul>
            </nav>
          </details>
        ) : null}
      </div>
    </header>
  );
}

// On a phone the reply stays under the thumb once the opening screen, which has
// its own button, has scrolled away.
export function GuestBar({ href, day, names }: { href: string; day: string | null; names: string }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const fromEnd = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
        // Out of the way at the foot of the page, where it would sit on the
        // footer.
        setShown(window.scrollY > window.innerHeight * 0.75 && fromEnd > 160);
      });
    };
    window.addEventListener("scroll", read, { passive: true });
    read();
    return () => {
      window.removeEventListener("scroll", read);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="ws-bar" data-shown={shown} inert={!shown}>
      <p>
        <strong>{names}</strong>
        {day ? <span>{day}</span> : null}
      </p>
      <Link href={href as Route} className="ws-btn ws-btn-small">
        RSVP
      </Link>
    </div>
  );
}
