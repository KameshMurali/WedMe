"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { motionAllowed } from "@/components/public/motion-gate";
import type { OpeningKind } from "@/lib/template-motion";

const SEEN_KEY = "ws-opened";
export const REPLAY_EVENT = "ws:open";

// Past the longest of the sixteen, names and all (wedding-motion.css).
const LASTS = 5400;

// The invitation opening: the design's own object (a door, an envelope, a moon
// gate) with the couple's initials on it, opening once onto the page behind.
//
// It is decoration and behaves like it. The page underneath is complete from the
// first byte, the cover never takes a tap, and someone who asked for less motion
// never sees it (wedding-motion.css).
//
//   page   a guest's visit. Fills the screen, once per visit; the inline script
//          runs before the first paint, so a returning guest does not get even
//          one frame of it.
//   stage  a design shown inside another page. Fills the opening screen only,
//          stays shut until that is in view, and can be asked to play again.
export function InvitationCover({
  slug,
  initials,
  kind,
  mode,
  children,
}: {
  slug: string;
  initials: string;
  kind: OpeningKind;
  mode: "page" | "stage";
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<"wait" | "play" | "done">(mode === "page" ? "play" : "wait");
  const key = `${SEEN_KEY}:${slug}`;

  useLayoutEffect(() => {
    if (mode !== "page") return;
    try {
      const opened = Number(window.sessionStorage.getItem(key));
      // Opened just now means this is the visit the cover is playing for.
      if (opened && Date.now() - opened > LASTS) setStage("done");
      else window.sessionStorage.setItem(key, String(Date.now()));
    } catch {
      // Private windows can refuse storage; the cover then simply plays.
    }
  }, [key, mode]);

  useEffect(() => {
    const hero = ref.current?.closest(".ws-hero");
    if (mode !== "stage" || !hero || !motionAllowed()) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        const share = entry.intersectionRect.height / Math.max(1, window.innerHeight);
        if (entry.isIntersecting && (entry.intersectionRatio > 0.6 || share > 0.45)) {
          setStage((now) => (now === "wait" ? "play" : now));
        }
      },
      { threshold: [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1] },
    );
    seen.observe(hero);
    const again = () => {
      setStage("wait");
      hero.scrollIntoView({ behavior: "smooth", block: "start" });
      // Shut, seen shut, and then opened.
      window.setTimeout(() => setStage("play"), 700);
    };
    window.addEventListener(REPLAY_EVENT, again);
    return () => {
      seen.disconnect();
      window.removeEventListener(REPLAY_EVENT, again);
    };
  }, [mode]);

  useEffect(() => {
    if (stage !== "play") return;
    const over = window.setTimeout(() => setStage("done"), LASTS);
    return () => window.clearTimeout(over);
  }, [stage]);

  return (
    <>
      <div
        ref={ref}
        className="ws-opening"
        aria-hidden="true"
        data-opening={kind}
        data-mode={mode}
        data-stage={stage}
        data-seen-key={key}
        hidden={stage === "done"}
        suppressHydrationWarning
      >
        {children}
        <div className="ws-seal">
          <span>{initials}</span>
        </div>
      </div>
      {mode === "page" ? (
        <script
          dangerouslySetInnerHTML={{
            // A fixed string: the key is read from the element, so nothing about
            // a wedding is ever written into a script.
            __html: `try{var c=document.currentScript.previousElementSibling,o=+sessionStorage.getItem(c.dataset.seenKey);if(o&&Date.now()-o>${LASTS})c.hidden=true}catch(e){}`,
          }}
        />
      ) : (
        // Nothing would ever open it.
        <noscript>
          <style>{`.ws-opening{display:none!important}`}</style>
        </noscript>
      )}
    </>
  );
}

/** On a design's own page: see it open again. */
export function ReplayOpening({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(REPLAY_EVENT))}>
      Play the opening again
    </button>
  );
}
