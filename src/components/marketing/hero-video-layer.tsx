"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";

// The video half of the editorial hero. The POSTER is rendered server-side by
// page.tsx and stays the LCP element; this only ever layers motion on top of a
// hero that is already complete without it.
//
// A video above the fold is the most expensive thing you can put there, so it
// is loaded defensively:
//
//   - the element ships with preload="none" and NO src. The source is attached
//     imperatively in an effect, which cannot run until after hydration, so the
//     video can never compete with the poster for bandwidth during first paint.
//   - never attached at all under reduced motion, under Save-Data, or on 2g.
//     Those visitors keep the poster, which is the whole picture anyway.
//   - paused off-screen (the same useInView pattern hero-showcase.tsx uses for
//     its float loops) so scrolling past returns the page to idle.
//   - sized to the screen. A phone has no use for the 1920 master, and on a
//     mobile data plan the difference between the two tiers is most of the
//     cost of the feature.
//   - opacity 0 until `canplay`, so it cross-fades up from the poster instead
//     of flashing a black frame.

type Connection = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
};

// Only an explicit ask for less data, or a link that is slow by any standard.
//
// This used to refuse on "3g", on downlink under 1.5Mbps and on rtt over 500ms
// as well. Those are Chrome's own guesses, they exist only in Chromium, and
// they are at their most pessimistic in the first moments of a page view, so
// the film was missing on Windows and Android in exactly the browsers that
// report them and present on the same connection in Safari. The poster stays up
// until enough of the film has arrived to play, so a slow link costs a wait
// nobody sees rather than a blank.
const LIGHTWEIGHT_TYPES = new Set(["slow-2g", "2g"]);

// Playback-rate drive. MIN/MAX_PLAYBACK are the range browsers actually honour
// — outside it they throw or silently mute — so every assignment is clamped to
// them regardless of what the velocity maths produces.
const REST_RATE = 0.72;
const MAX_RATE = 1.55;
const VELOCITY_FULL = 36; // px per frame at which the rate reaches MAX_RATE
const RATE_DECAY = 0.12;
const RATE_EPSILON = 0.01;
const MIN_PLAYBACK = 0.0625;
const MAX_PLAYBACK = 16;

export type HeroVideoTier = { mp4: string; webm?: string };

// Device pixels, not CSS pixels. A 390px phone at DPR 3 needs 1170 real pixels
// and a 768px tablet at DPR 2 needs 1536, so a CSS-width breakpoint would hand
// the phone the smaller file and the tablet the same one — backwards. Comparing
// against the narrow tier's own width is the question actually being asked:
// "is this screen bigger than the smaller file?"
const NARROW_TIER_WIDTH = 1280;

function prefersLightweight() {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;

  // navigator.connection is Chromium-only: Safari and Firefox report nothing,
  // so this returns false there and those visitors always get the video. That
  // is a real hole and is NOT fixed here — stating it rather than implying the
  // guard is universal. The honest mitigation is that the video is already
  // weightless until after hydration and the poster alone is a complete hero.
  if (!connection) return false;

  if (connection.saveData) return true;
  if (connection.effectiveType && LIGHTWEIGHT_TYPES.has(connection.effectiveType)) return true;

  return false;
}

function pickTier(wide: HeroVideoTier, narrow: HeroVideoTier): HeroVideoTier {
  const devicePixels = window.innerWidth * (window.devicePixelRatio || 1);
  return devicePixels > NARROW_TIER_WIDTH ? wide : narrow;
}

export function HeroVideoLayer({
  wide,
  narrow,
  className,
}: {
  wide: HeroVideoTier;
  narrow: HeroVideoTier;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLVideoElement>(null);
  const inView = useInView(ref, { amount: 0.1 });
  const [ready, setReady] = useState(false);

  // Attaching the source here, rather than as <source> children, is what keeps
  // it off the critical path: the element is in the markup but weightless until
  // this runs. The effect only writes to the DOM — there is no setState in it,
  // so it cannot cascade a render.
  //
  // reduceMotion is null on the first client render while motion reads the
  // media query, so this waits for a real boolean rather than arming on a
  // falsy initial value.
  useEffect(() => {
    const video = ref.current;
    if (!video || reduceMotion !== false) return;

    const attach = () => {
      if (video.src || prefersLightweight()) return false;
      const tier = pickTier(wide, narrow);

      // Ask about the CODEC, not just the container. `canPlayType("video/webm")`
      // answers about the wrapper and several engines return "maybe" for it
      // while being unable to decode what is inside — which is precisely how a
      // 10-bit VP9 shipped to iPhones that cannot decode it and showed nothing
      // but the poster. "probably" is the only answer worth acting on here.
      const canWebm =
        Boolean(tier.webm) &&
        video.canPlayType('video/webm; codecs="vp9"') === "probably";
      // preload="none" is what keeps the element weightless until now, and it
      // has to go here: with it still set, load() fetches nothing until
      // something calls play(). When this ran late, from the retry below, the
      // play effect had already been and gone, so `canplay` never came and the
      // film never showed for the rest of the visit.
      video.preload = "auto";
      video.src = canWebm && tier.webm ? tier.webm : tier.mp4;
      video.load();
      if (video.getBoundingClientRect().bottom > 0) void video.play().catch(() => {});
      return true;
    };

    // The belt to that braces. A capability query is ADVISORY: it is the
    // browser's opinion before it has seen the file, and it can be wrong about
    // a profile, a bit depth or a hardware path that is missing. H.264 High is
    // decodable essentially everywhere, so any failure on the WebM falls back
    // to it rather than leaving a reader with a still image and no explanation.
    // Guarded against looping: it only ever swaps once, toward the mp4.
    const onError = () => {
      const tier = pickTier(wide, narrow);
      if (!video.src.endsWith(tier.mp4)) {
        video.src = tier.mp4;
        video.load();
        void video.play().catch(() => {});
      }
    };
    video.addEventListener("error", onError);

    if (attach()) return;

    // The guard said no — but it may have asked at the worst possible moment,
    // and the first version of this code took that first answer as final.
    //
    // effectiveType, downlink and rtt are a ROLLING ESTIMATE. In the first
    // moments after a navigation, before enough samples have accumulated,
    // Chrome frequently reports "3g" or an inflated rtt on a perfectly good
    // connection, then settles. Sampling once, in an effect whose deps never
    // change, meant a single pessimistic reading disabled the hero video for
    // the whole page view. Reproduced: with the connection reporting 3g at
    // mount and 4g a second later, the video never loaded at all — which is
    // exactly the "sometimes it doesn't play" this is fixing.
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    const timer: ReturnType<typeof setTimeout> = setTimeout(() => retry(), 2500);

    const retry = () => {
      if (!attach()) return;
      connection?.removeEventListener?.("change", retry);
      clearTimeout(timer);
    };

    // A backstop for the case where the estimate is simply stale and `change`
    // never fires. One late check, not a poll: if the connection is genuinely
    // slow this asks once more and then stops, so a bad link still only ever
    // costs the poster.

    connection?.addEventListener?.("change", retry);

    return () => {
      video.removeEventListener("error", onError);
      connection?.removeEventListener?.("change", retry);
      clearTimeout(timer);
    };
  }, [wide, narrow, reduceMotion]);

  // Scroll VELOCITY drives playbackRate. This is the owner's "the video takes
  // the movement", and it is deliberately not the literal version of it:
  // scrubbing currentTime is impossible on this asset. Measured with ffprobe,
  // the shipped clip carries ONE keyframe across 97 frames, so every seek
  // decodes from zero — a 120-tick sweep painted a single frame, with seek
  // latency of 731ms median and 1696ms worst case. Re-encoding all-intra to fix
  // that costs 4.68MB in H.264 and 6.13MB in VP9, against a 2.5MB/1.2MB budget.
  //
  // Rate, on the other hand, is free: no extra bytes, no seeking, and the
  // picture never freezes. Scroll fast and the mandap rushes toward you; stop
  // and it settles.
  useEffect(() => {
    const video = ref.current;
    if (!video || !video.src || reduceMotion !== false || !inView) return;

    let frame = 0;
    let rate = REST_RATE;
    let lastY = window.scrollY;

    const tick = () => {
      const y = window.scrollY;
      const velocity = Math.abs(y - lastY);
      lastY = y;

      // The target collapses to REST_RATE as velocity approaches zero, so the
      // decay back to rest is the same line rather than a separate branch.
      const target = REST_RATE + (MAX_RATE - REST_RATE) * Math.min(velocity / VELOCITY_FULL, 1);
      rate += (target - rate) * RATE_DECAY;
      const next = Math.min(Math.max(rate, MIN_PLAYBACK), MAX_PLAYBACK);

      if (Math.abs(video.playbackRate - next) > RATE_EPSILON) {
        // Safari throws when the element is between sources, and an exception
        // inside a rAF callback kills the loop for the rest of the session.
        try {
          video.playbackRate = next;
        } catch {}
      }
      frame = requestAnimationFrame(tick);
    };

    // scrollY is sampled inside rAF rather than from a scroll listener: nothing
    // sits on the scroll path, and the read cannot force a reflow because
    // nothing in the loop writes layout.
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      try {
        video.playbackRate = REST_RATE;
      } catch {}
    };
  }, [inView, ready, reduceMotion]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !video.src) return;
    if (inView) {
      // play() rejects when a phone will not autoplay, which on an iPhone means
      // Low Power Mode. A touch is allowed to start it, so the first one does.
      // Until then the poster is there.
      const controller = new AbortController();
      const start = () => {
        void video.play().then(
          () => controller.abort(),
          () => {},
        );
      };
      video.play().catch(() => {
        if (controller.signal.aborted) return;
        for (const type of ["touchend", "pointerup", "keydown"]) {
          document.addEventListener(type, start, { signal: controller.signal, passive: true });
        }
      });
      return () => controller.abort();
    }
    video.pause();
  }, [inView, ready]);

  return (
    <video
      ref={ref}
      aria-hidden="true"
      muted
      loop
      playsInline
      preload="none"
      onCanPlay={(event) => {
        try {
          event.currentTarget.playbackRate = REST_RATE;
        } catch {}
        setReady(true);
      }}
      className={className}
      style={{ opacity: ready ? 1 : 0, transition: "opacity 900ms ease-out" }}
    />
  );
}
