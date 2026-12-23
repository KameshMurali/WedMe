"use client";

import { useEffect, useState } from "react";

const STEP = 100;

// Stops every timed animation on the page and sets them all to one moment.
export function Stepper({ from }: { from: number }) {
  const [time, setTime] = useState(from);

  useEffect(() => {
    // The covers put themselves away on a timer of their own; here they stay.
    const covers = [...document.querySelectorAll<HTMLElement>(".ws-opening")];
    const keep = new MutationObserver((changes) => {
      for (const { target } of changes) (target as HTMLElement).hidden = false;
    });
    for (const cover of covers) keep.observe(cover, { attributes: true, attributeFilter: ["hidden"] });
    return () => keep.disconnect();
  }, []);

  useEffect(() => {
    const set = () => {
      for (const animation of document.getAnimations()) {
        if (animation.timeline !== document.timeline) continue;
        animation.pause();
        animation.currentTime = time;
      }
    };
    set();
    const again = window.setInterval(set, 200);
    return () => window.clearInterval(again);
  }, [time]);

  return (
    <button
      type="button"
      onClick={() => setTime((now) => now + STEP)}
      style={{ position: "fixed", right: 0, bottom: 0, zIndex: 99, padding: "2px 8px", background: "#000", color: "#fff", fontSize: 12 }}
    >
      {time} ms
    </button>
  );
}
