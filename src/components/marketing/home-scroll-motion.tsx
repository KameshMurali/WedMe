"use client";

import { useEffect } from "react";

// The homepage's three jobs that CSS cannot do for every visitor.
//
// 1. MEASURE THE GUEST DECK. The three cards pile up at every width now, and a
//    phone card can be taller than the screen. globals.css pins each one by its
//    bottom edge when that happens, which needs the card's own height, and CSS
//    has no way to say "my height" in a `top`.
//
// 2. DRIVE THE SCROLL BEATS WHERE THE BROWSER CANNOT. iPhones and iPads before
//    iOS 26, Safari before 26 and Firefox before 159 have no scroll timelines,
//    and those visitors used to get a still page. Here they get the same
//    keyframes, scrubbed by --p (0 to 1) from one passive listener. Everywhere
//    else this half never starts, so the browsers that can run the page off the
//    main thread still do.
//
// 3. FETCH THE CEREMONY PHOTOGRAPHS TOGETHER. They are lazy, and seven of the
//    eight wait outside the stage, so each one was only requested as its slide
//    arrived and a phone showed a bare colour panel first.
//
// Renders nothing, and the page is complete without it: every rule it unlocks
// sits behind an attribute only this file sets.

const TIMELINES = "animation-timeline: view()";
const NEUTRAL_TINT = "#140e24";

// The conveyor's keyframes swap a slide every 12.5% of the track, half way
// through a move that runs from 7.5% to 12.5%.
const SLIDES = 8;
const SWAP_MIDPOINT = 0.025;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

function measureDeck() {
  const deck = document.querySelector<HTMLElement>(".guest-deck");
  if (!deck) return () => {};

  const cards = deck.querySelectorAll<HTMLElement>(".guest-deck-card");
  const observer = new ResizeObserver(() => {
    // offsetHeight, not getBoundingClientRect: the cards are scaled.
    for (const card of cards) card.style.setProperty("--card-h", `${card.offsetHeight}px`);
    deck.dataset.deck = "measured";
  });
  for (const card of cards) observer.observe(card);

  return () => {
    observer.disconnect();
    delete deck.dataset.deck;
  };
}

function loadCeremonyPhotos() {
  const track = document.querySelector(".ceremony-track");
  if (!track) return () => {};

  // One screen early, so nobody who leaves from the hero pays for them.
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      for (const photo of track.querySelectorAll("img")) photo.loading = "eager";
      observer.disconnect();
    },
    { rootMargin: "100% 0px" },
  );
  observer.observe(track);

  return () => observer.disconnect();
}

function driveFromScroll() {
  const root = document.documentElement;
  const one = (selector: string) => document.querySelector<HTMLElement>(selector);
  const page = one(".page-wash");
  if (!page) return () => {};

  const hairline = one(".scroll-progress-hairline");
  const heroMedia = one(".hero-media-drift");
  const overture = one(".hero-overture-near");
  const track = one(".ceremony-track");
  const steps = [...document.querySelectorAll<HTMLElement>(".ceremony-step")];
  const deck = one(".guest-deck");
  const cards = [...document.querySelectorAll<HTMLElement>(".guest-deck-card")];
  const riteBand = one(".rite-band");

  const tints = steps.map((step) => getComputedStyle(step).getPropertyValue("--ceremony-tint").trim());
  let tint = "";

  // Hidden only if still below the fold, so nothing a visitor is already
  // looking at blinks out and fades back.
  const reveals = [...page.querySelectorAll<HTMLElement>(".scroll-reveal, .intro-proof, .ceremony-step")];
  const waiting = reveals.filter((el) => el.getBoundingClientRect().top > window.innerHeight);
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.reveal = "in";
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  for (const el of waiting) {
    el.dataset.reveal = "wait";
    observer.observe(el);
  }

  const set = (el: HTMLElement | null, progress: number) => {
    el?.style.setProperty("--p", clamp(progress).toFixed(4));
  };

  let frame = 0;
  const update = () => {
    frame = 0;
    const y = window.scrollY;
    const vh = window.innerHeight;

    // Read everything before writing anything, or each write costs a layout.
    const pageRoom = root.scrollHeight - vh;
    const trackBox = track?.getBoundingClientRect();
    const deckBox = deck?.getBoundingClientRect();
    const riteTop = riteBand?.getBoundingClientRect().top ?? Infinity;

    set(hairline, pageRoom > 0 ? y / pageRoom : 0);
    set(heroMedia, y / vh);
    set(overture, (y / vh - 0.08) / 0.26);

    let nextTint = "";
    if (trackBox) {
      // `contain`: 0 when the track's top meets the top of the window, 1 when
      // its bottom meets the bottom.
      const room = trackBox.height - vh;
      const progress = room > 0 ? -trackBox.top / room : 0;
      set(track, progress);
      // Only while the stage is up. On the plain list the tint stays put.
      if (progress > 0 && track && getComputedStyle(track).minHeight !== "0px") {
        const slide = Math.floor(clamp(progress) * SLIDES + SWAP_MIDPOINT * SLIDES);
        nextTint = tints[Math.min(slide, SLIDES - 1)] ?? "";
      }
    }
    if (riteTop < vh * 0.8) nextTint = NEUTRAL_TINT;
    if (nextTint !== tint) {
      tint = nextTint;
      if (tint) page.style.setProperty("--wash-tint", tint);
      else page.style.removeProperty("--wash-tint");
    }

    if (deckBox) {
      // `cover`, with the ranges .guest-deck-card declares in globals.css.
      const cover = (vh - deckBox.top) / (deckBox.height + vh);
      cards.forEach((card, i) => set(card, (cover - (0.4 + i * 0.13)) / 0.18));
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  root.dataset.scrollScript = "";
  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    observer.disconnect();
    for (const el of waiting) delete el.dataset.reveal;
    page.style.removeProperty("--wash-tint");
    delete root.dataset.scrollScript;
  };
}

export function HomeScrollMotion() {
  useEffect(() => measureDeck(), []);
  useEffect(() => loadCeremonyPhotos(), []);

  useEffect(() => {
    if (CSS.supports(TIMELINES)) return;

    // Followed live, because it is a switch people flip while the page is open.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    const apply = () => {
      stop();
      stop = still.matches ? () => {} : driveFromScroll();
    };
    apply();
    still.addEventListener("change", apply);

    return () => {
      still.removeEventListener("change", apply);
      stop();
    };
  }, []);

  return null;
}
