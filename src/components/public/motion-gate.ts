// The three questions every moving picture on a guest page asks before it moves:
// does this guest want motion, is it on screen, and has it been paused.

export function motionAllowed() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !connection?.saveData;
}

/** The pause button (hero-media.tsx) writes this on the site's outer element. */
export function isPaused(element: Element) {
  return element.closest<HTMLElement>(".ws")?.dataset.still === "true";
}

/**
 * Calls `draw` about thirty times a second while the element is on screen and
 * the tab is open, with the seconds it has actually been running. Off screen it
 * costs nothing at all.
 */
export function whileSeen(element: Element, draw: (seconds: number, step: number) => void) {
  let frame = 0;
  let last = 0;
  let elapsed = 0;

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const gap = now - last;
    if (gap < 30) return;
    last = now;
    if (isPaused(element)) return;
    // A tab coming back must not jump.
    const step = Math.min(gap, 60) / 1000;
    elapsed += step;
    draw(elapsed, step);
  };

  const seen = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });
  seen.observe(element);

  return () => {
    seen.disconnect();
    cancelAnimationFrame(frame);
  };
}
