// The couple's monogram: their initials inside a laurel, the mark a stationer
// would cut once and press onto every piece in the suite.
//
// Decoration, always beside the names in full, so it is never read aloud.

import type { Suite } from "@/lib/wedding-suite";

const PAIRS = 9;
const RING = 61;
const FOOT = 7;
const STEP = 15;

// One slender leaf, pointing right from its own stem.
const LEAF = "M0 0C2.9-4.6 9.3-5.2 16-.6 9.9 3 3.8 3 0 0Z";

const onRing = (degrees: number) => {
  const radians = (degrees * Math.PI) / 180;
  return `${(80 + RING * Math.cos(radians)).toFixed(2)} ${(80 + RING * Math.sin(radians)).toFixed(2)}`;
};

/** One side of the laurel: leaves in pairs, smaller as they climb, one at the tip. */
function branch(side: 1 | -1) {
  return Array.from({ length: PAIRS + 1 }, (_, step) => {
    const angle = 90 - side * (FOOT + step * STEP);
    const along = angle - side * 90;
    const size = 1 - step * 0.035;
    const leaf = (turn: number, scale: number) =>
      `translate(${onRing(angle)}) rotate(${(along + side * turn).toFixed(1)}) scale(${scale.toFixed(3)} ${(side * scale).toFixed(3)})`;
    return step === PAIRS ? [leaf(0, size)] : [leaf(-33, size), leaf(33, size * 0.86)];
  }).flat();
}

const BRANCHES = [...branch(1), ...branch(-1)];

// The stem under the leaves: the ring, left open at the top.
const TIP = FOOT + PAIRS * STEP;
const STEM = `M${onRing(90 - TIP)}A${RING} ${RING} 0 1 1 ${onRing(90 + TIP)}`;

// A frame whose lines run on past its corners, the way a page of print is ruled.
const RULES = "M22 6V154M138 6V154M6 22H154M6 138H154";

// A lotus opened flat, as it is cut into a temple floor: petals round a ring, and
// the points of a second row showing between them.
const PETALS = Array.from({ length: 12 }, (_, index) => index * 30);
const PETAL = "M80 27C88.6 20.6 89.4 12.4 80 3.4C70.6 12.4 71.4 20.6 80 27Z";
const PETAL_BEHIND = "M75.4 14.6C76.6 11.2 78 8.6 80 6.2C82 8.6 83.4 11.2 84.6 14.6";

export function Crest({ suite, className }: { suite: Suite; className?: string }) {
  const { initials, kind } = suite;
  if (!initials) return null;
  if (kind === "garland") {
    // A wreath of roses instead: a picture, set behind the letters in CSS.
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "hairline") {
    // Four rules crossing at the corners, a fifth between the two letters.
    const letters = initials.split(" & ");
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <path className="ws-crest-rule" d={letters.length > 1 ? `${RULES}M80 6V154` : RULES} />
          <path className="ws-crest-rule ws-crest-rule-inner" d="M29 29H131V131H29Z" />
        </svg>
        <span className="ws-crest-letters">
          {letters.map((letter, index) => (
            <b key={index}>{letter}</b>
          ))}
        </span>
      </span>
    );
  }
  if (kind === "toran") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          {PETALS.map((turn) => (
            <g key={turn} transform={`rotate(${turn} 80 80)`}>
              <path className="ws-crest-rule" d={PETAL} />
              <path className="ws-crest-rule ws-crest-rule-inner" d={PETAL_BEHIND} transform="rotate(15 80 80)" />
            </g>
          ))}
          <circle className="ws-crest-rule" cx="80" cy="80" r="51" />
          <circle className="ws-crest-beads" cx="80" cy="80" r="46" pathLength="96" />
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "marquee") {
    // A lens seen from the front: its rim, the marks round it, and the streak
    // of light that crosses a frame when a lamp shines into one (in CSS).
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <circle className="ws-crest-rule" cx="80" cy="80" r="77" />
          <circle className="ws-crest-marks" cx="80" cy="80" r="69" pathLength="120" />
          <circle className="ws-crest-rule ws-crest-rule-inner" cx="80" cy="80" r="61" />
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  return (
    <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
      <svg viewBox="0 0 160 160" fill="none">
        <path className="ws-crest-stem" d={STEM} />
        {BRANCHES.map((transform) => (
          <path key={transform} className="ws-crest-leaf" d={LEAF} transform={transform} />
        ))}
      </svg>
      <span>{initials}</span>
    </span>
  );
}
