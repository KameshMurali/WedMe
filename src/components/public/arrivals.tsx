"use client";

import { useEffect, useRef } from "react";

import { motionAllowed } from "@/components/public/motion-gate";

// What is drawn, inked or uncovered as a guest reaches it (wedding-motion.css).
const ARRIVING = [
  ".ws-section h2",
  ".ws-event h4",
  ".ws-reply h2",
  ".ws-invite-lead",
  ".ws-invite-photo",
  ".ws-event-image",
  ".ws-chapter-image",
  ".ws-wall li",
  ".ws-fest-day h3",
  ".ws-swatches",
].join(",");

/**
 * Starts each of those moments once, when it comes into view, and lets it run to
 * the end by itself.
 *
 * They used to be tied to the scroll position, and that was the defect: a guest
 * who stopped scrolling halfway was left looking at half a heading and a
 * photograph with its sides missing. A page that is standing still is finished.
 *
 * Nothing is hidden by the server or by the stylesheet alone. Only something
 * this has marked, below the screen, waits; so without scripts, with less motion
 * asked for, or in a browser that lacks any of it, the page is simply complete.
 */
export function Arrivals() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const site = ref.current?.closest(".ws");
    if (!site || !motionAllowed()) return;

    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.arrive = "go";
          seen.unobserve(entry.target);
        }
      },
      // Almost at once: a heading still arriving is a gap at the foot of the page.
      { rootMargin: "0px 0px -2% 0px" },
    );

    const waiting = [...site.querySelectorAll<HTMLElement>(ARRIVING)].filter(
      // Already on the screen, or above it: leave it be.
      (element) => element.getBoundingClientRect().top > window.innerHeight,
    );
    for (const element of waiting) {
      element.dataset.arrive = "wait";
      seen.observe(element);
    }

    return () => {
      seen.disconnect();
      for (const element of waiting) delete element.dataset.arrive;
    };
  }, []);

  return <span ref={ref} hidden />;
}
