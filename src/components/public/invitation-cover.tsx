"use client";

import { useLayoutEffect, useState } from "react";

const SEEN_KEY = "ws-opened";

// The invitation opening: two leaves with the couple's initials between them,
// parting once to show the page behind.
//
// It is decoration and behaves like it. The page underneath is complete from the
// first byte, the leaves never take a tap, they are gone in about a second, they
// play once per visit, and someone who asked for less motion never sees them
// (wedding-site.css). The inline script runs before the first paint, so a
// returning guest does not get even one frame of a cover.
export function InvitationCover({ slug, initials, mark }: { slug: string; initials: string; mark: React.ReactNode }) {
  const [seen, setSeen] = useState(false);
  const key = `${SEEN_KEY}:${slug}`;

  useLayoutEffect(() => {
    try {
      const opened = Number(window.sessionStorage.getItem(key));
      // Opened just now means this is the visit the cover is playing for.
      if (opened && Date.now() - opened > 3000) setSeen(true);
      else window.sessionStorage.setItem(key, String(Date.now()));
    } catch {
      // Private windows can refuse storage; the cover then simply plays.
    }
  }, [key]);

  if (seen) return null;

  return (
    <>
      <div className="ws-opening" aria-hidden="true" data-seen-key={key}>
        <span className="ws-leaf" />
        <span className="ws-leaf" />
        <div className="ws-seal">
          {mark}
          <span>{initials}</span>
        </div>
      </div>
      <script
        dangerouslySetInnerHTML={{
          // A fixed string: the key is read from the element, so nothing about a
          // wedding is ever written into a script.
          __html: `try{var c=document.currentScript.previousElementSibling,o=+sessionStorage.getItem(c.dataset.seenKey);if(o&&Date.now()-o>3000)c.style.display="none"}catch(e){}`,
        }}
      />
    </>
  );
}
