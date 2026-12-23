"use client";

import { useLayoutEffect } from "react";

/**
 * Carries the design's own paper past the edges of the page.
 *
 * A phone shows the document's background when a page is pulled past its end,
 * behind the browser's own bars, and while the next page is on its way. That was
 * the product's lavender. The two variables outlive the page on purpose: they
 * are what the loading screen between two pages is painted with.
 */
export function SiteGround({ ground, line }: { ground: string; line: string }) {
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    const body = document.body.style;
    root.setProperty("--site-ground", ground);
    root.setProperty("--site-line", line);
    body.backgroundColor = ground;
    return () => {
      body.backgroundColor = "";
    };
  }, [ground, line]);

  return null;
}
