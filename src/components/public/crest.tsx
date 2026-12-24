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
// a second row showing between them.
const PETALS = Array.from({ length: 12 }, (_, index) => index * 30);
const PETAL = "M80 27C88.6 20.6 89.4 12.4 80 3.4C70.6 12.4 71.4 20.6 80 27Z";
const PETAL_BEHIND = "M74.6 26.2C73.6 19 75.6 13.6 80 8.6C84.4 13.6 86.4 19 85.4 26.2";

// The arch of flame that stands behind the deity in a South Indian temple, open at the
// foot and resting on two steps. Thirteen flames, the one at the top the tallest.
const ARCH = { x: 80, y: 78, r: 50 };
const archAt = (degrees: number, r = ARCH.r) => {
  const radians = (degrees * Math.PI) / 180;
  return `${(ARCH.x + r * Math.cos(radians)).toFixed(2)} ${(ARCH.y + r * Math.sin(radians)).toFixed(2)}`;
};
const ARCH_LINE = (r: number) => `M${archAt(130, r)}A${r} ${r} 0 1 1 ${archAt(50, r)}`;
const FLAMES = Array.from({ length: 13 }, (_, index) => ({
  turn: (index - 6) * 21.5,
  size: 1 - Math.abs(index - 6) * 0.045,
}));
// Standing on the ring at twelve o'clock, its tip leaning over.
const FLAME = "M0 0C-7.4-4.6-7.2-12.4 1.4-21.6C1-15.6 7.8-11.6 6.2-4.8C5.4-1.6 2.8-.2 0 0Z";
const ARCH_FOOT = "M40 118H57M103 118H120M34 124H126M27 131H133";

// One of the twelve lights of a rose window, its cusped head towards the rim.
const LIGHT = "M73.6 40.4L70 20.6A6.4 6.4 0 0 1 74.6 13.4Q78 12.2 80 9.6Q82 12.2 85.4 13.4A6.4 6.4 0 0 1 90 20.6L86.4 40.4";

// A kolam for one door: a single line that turns eight times, a dot in every turn.
const TURNS =
  "M150.0 82.2Q151.0 80.0 150.0 77.8Q149.0 75.5 146.3 74.1Q143.5 72.6 139.5 72.7Q135.5 72.7 131.0 74.5Q126.5 76.3 122.4 79.9Q118.3 83.5 115.3 88.4Q112.3 93.4 111.0 99.0Q109.6 104.6 109.9 110.1Q110.3 115.5 112.2 120.0Q114.1 124.4 116.9 127.3Q119.7 130.1 122.7 131.1Q125.6 132.0 127.9 131.1Q130.2 130.2 131.1 127.9Q132.0 125.6 131.1 122.7Q130.1 119.7 127.3 116.9Q124.4 114.1 120.0 112.2Q115.5 110.3 110.1 109.9Q104.6 109.6 99.0 111.0Q93.4 112.3 88.4 115.3Q83.5 118.3 79.9 122.4Q76.3 126.5 74.5 131.0Q72.7 135.5 72.7 139.5Q72.6 143.5 74.1 146.3Q75.5 149.0 77.8 150.0Q80.0 151.0 82.2 150.0Q84.5 149.0 85.9 146.3Q87.4 143.5 87.3 139.5Q87.3 135.5 85.5 131.0Q83.7 126.5 80.1 122.4Q76.5 118.3 71.6 115.3Q66.6 112.3 61.0 111.0Q55.4 109.6 49.9 109.9Q44.5 110.3 40.0 112.2Q35.6 114.1 32.7 116.9Q29.9 119.7 28.9 122.7Q28.0 125.6 28.9 127.9Q29.8 130.2 32.1 131.1Q34.4 132.0 37.3 131.1Q40.3 130.1 43.1 127.3Q45.9 124.4 47.8 120.0Q49.7 115.5 50.1 110.1Q50.4 104.6 49.0 99.0Q47.7 93.4 44.7 88.4Q41.7 83.5 37.6 79.9Q33.5 76.3 29.0 74.5Q24.5 72.7 20.5 72.7Q16.5 72.6 13.7 74.1Q11.0 75.5 10.0 77.8Q9.0 80.0 10.0 82.2Q11.0 84.5 13.7 85.9Q16.5 87.4 20.5 87.3Q24.5 87.3 29.0 85.5Q33.5 83.7 37.6 80.1Q41.7 76.5 44.7 71.6Q47.7 66.6 49.0 61.0Q50.4 55.4 50.1 49.9Q49.7 44.5 47.8 40.0Q45.9 35.6 43.1 32.7Q40.3 29.9 37.3 28.9Q34.4 28.0 32.1 28.9Q29.8 29.8 28.9 32.1Q28.0 34.4 28.9 37.3Q29.9 40.3 32.7 43.1Q35.6 45.9 40.0 47.8Q44.5 49.7 49.9 50.1Q55.4 50.4 61.0 49.0Q66.6 47.7 71.6 44.7Q76.5 41.7 80.1 37.6Q83.7 33.5 85.5 29.0Q87.3 24.5 87.3 20.5Q87.4 16.5 85.9 13.7Q84.5 11.0 82.2 10.0Q80.0 9.0 77.8 10.0Q75.5 11.0 74.1 13.7Q72.6 16.5 72.7 20.5Q72.7 24.5 74.5 29.0Q76.3 33.5 79.9 37.6Q83.5 41.7 88.4 44.7Q93.4 47.7 99.0 49.0Q104.6 50.4 110.1 50.1Q115.5 49.7 120.0 47.8Q124.4 45.9 127.3 43.1Q130.1 40.3 131.1 37.3Q132.0 34.4 131.1 32.1Q130.2 29.8 127.9 28.9Q125.6 28.0 122.7 28.9Q119.7 29.9 116.9 32.7Q114.1 35.6 112.2 40.0Q110.3 44.5 109.9 49.9Q109.6 55.4 111.0 61.0Q112.3 66.6 115.3 71.6Q118.3 76.5 122.4 80.1Q126.5 83.7 131.0 85.5Q135.5 87.3 139.5 87.3Q143.5 87.4 146.3 85.9Q149.0 84.5 150.0 82.2Z";
const TURN_DOTS = Array.from({ length: 8 }, (_, index) => {
  const angle = (index * Math.PI) / 4;
  return [Number((80 + 64 * Math.cos(angle)).toFixed(2)), Number((80 + 64 * Math.sin(angle)).toFixed(2))] as const;
});

// The running wave that goes round the rim of a Greek plate.
const RUNNING_WAVE =
  "M80.0 18.0C90.9 19.0 90.3 5.7 103.2 8.7C111.9 12.1 110.4 20.3 102.5 17.4M103.7 22.7C113.4 27.8 117.9 15.3 128.7 23.0C135.5 29.5 130.9 36.5 124.8 30.8M123.8 36.2C130.9 44.5 139.8 34.7 146.8 46.0C150.6 54.6 143.7 59.3 140.2 51.7M137.3 56.3C140.6 66.7 152.6 61.1 154.8 74.1C154.9 83.5 146.8 85.3 146.4 76.9M142.0 80.0C141.0 90.9 154.3 90.3 151.3 103.2C147.9 111.9 139.7 110.4 142.6 102.5M137.3 103.7C132.2 113.4 144.7 117.9 137.0 128.7C130.5 135.5 123.5 130.9 129.2 124.8M123.8 123.8C115.5 130.9 125.3 139.8 114.0 146.8C105.4 150.6 100.7 143.7 108.3 140.2M103.7 137.3C93.3 140.6 98.9 152.6 85.9 154.8C76.5 154.9 74.7 146.8 83.1 146.4M80.0 142.0C69.1 141.0 69.7 154.3 56.8 151.3C48.1 147.9 49.6 139.7 57.5 142.6M56.3 137.3C46.6 132.2 42.1 144.7 31.3 137.0C24.5 130.5 29.1 123.5 35.2 129.2M36.2 123.8C29.1 115.5 20.2 125.3 13.2 114.0C9.4 105.4 16.3 100.7 19.8 108.3M22.7 103.7C19.4 93.3 7.4 98.9 5.2 85.9C5.1 76.5 13.2 74.7 13.6 83.1M18.0 80.0C19.0 69.1 5.7 69.7 8.7 56.8C12.1 48.1 20.3 49.6 17.4 57.5M22.7 56.3C27.8 46.6 15.3 42.1 23.0 31.3C29.5 24.5 36.5 29.1 30.8 35.2M36.2 36.2C44.5 29.1 34.7 20.2 46.0 13.2C54.6 9.4 59.3 16.3 51.7 19.8M56.3 22.7C66.7 19.4 61.1 7.4 74.1 5.2C83.5 5.1 85.3 13.2 76.9 13.6";
// Two palm fronds, crossed at the foot.
const FRONDS =
  "M74.0 148.0L66.3 139.3L58.7 130.6L51.3 121.9L44.3 113.1L37.7 104.4L31.7 95.7L26.4 87.0L21.8 78.3L18.1 69.6L15.2 60.9L13.2 52.1L12.2 43.4L12.1 34.7L13.0 26.0M58.7 130.6Q52.7 131.2 48.8 130.5M58.7 130.6Q60.4 123.3 58.4 119.6M51.3 121.9Q44.9 122.4 40.7 121.6M51.3 121.9Q53.3 114.1 51.3 110.0M44.3 113.1Q37.4 113.5 33.0 112.4M44.3 113.1Q46.6 104.9 44.6 100.3M37.7 104.4Q30.4 104.6 25.9 103.2M37.7 104.4Q40.5 95.7 38.6 90.8M31.7 95.7Q24.0 95.6 19.3 93.8M31.7 95.7Q35.0 86.6 33.3 81.2M26.4 87.0Q18.3 86.4 13.5 84.2M26.4 87.0Q30.4 77.6 29.0 71.7M21.8 78.3Q14.2 77.2 9.9 74.9M21.8 78.3Q26.2 69.7 25.3 64.1M18.1 69.6Q10.9 68.0 7.2 65.6M18.1 69.6Q22.8 61.8 22.4 56.5M15.2 60.9Q8.6 58.8 5.4 56.4M15.2 60.9Q20.2 53.9 20.5 49.1M13.2 52.1Q7.3 49.7 4.6 47.2M13.2 52.1Q18.5 46.1 19.3 41.7M12.2 43.4Q6.9 40.5 4.9 38.1M12.2 43.4Q17.7 38.4 19.0 34.5M12.1 34.7Q7.5 31.5 6.1 29.2M12.1 34.7Q17.7 30.6 19.5 27.3M13.0 26.0Q9.1 22.6 8.2 20.4M13.0 26.0Q18.6 22.8 20.7 20.1M86.0 148.0L93.7 139.3L101.3 130.6L108.7 121.9L115.7 113.1L122.3 104.4L128.3 95.7L133.6 87.0L138.2 78.3L141.9 69.6L144.8 60.9L146.8 52.1L147.8 43.4L147.9 34.7L147.0 26.0M101.3 130.6Q99.6 123.3 101.6 119.6M101.3 130.6Q107.3 131.2 111.2 130.5M108.7 121.9Q106.7 114.1 108.7 110.0M108.7 121.9Q115.1 122.4 119.3 121.6M115.7 113.1Q113.4 104.9 115.4 100.3M115.7 113.1Q122.6 113.5 127.0 112.4M122.3 104.4Q119.5 95.7 121.4 90.8M122.3 104.4Q129.6 104.6 134.1 103.2M128.3 95.7Q125.0 86.6 126.7 81.2M128.3 95.7Q136.0 95.6 140.7 93.8M133.6 87.0Q129.6 77.6 131.0 71.7M133.6 87.0Q141.7 86.4 146.5 84.2M138.2 78.3Q133.8 69.7 134.7 64.1M138.2 78.3Q145.8 77.2 150.1 74.9M141.9 69.6Q137.2 61.8 137.6 56.5M141.9 69.6Q149.1 68.0 152.8 65.6M144.8 60.9Q139.8 53.9 139.5 49.1M144.8 60.9Q151.4 58.8 154.6 56.4M146.8 52.1Q141.5 46.1 140.7 41.7M146.8 52.1Q152.7 49.7 155.4 47.2M147.8 43.4Q142.3 38.4 141.0 34.5M147.8 43.4Q153.1 40.5 155.1 38.1M147.9 34.7Q142.3 30.6 140.5 27.3M147.9 34.7Q152.5 31.5 153.9 29.2M147.0 26.0Q141.4 22.8 139.3 20.1M147.0 26.0Q150.9 22.6 151.8 20.4";

// The ten-pointed star that the lattice is cut from: one line, laid over and over itself.
const DECAGRAM = "M80.0 5.0L151.3 103.2L35.9 140.7L35.9 19.3L151.3 56.8L80.0 155.0L8.7 56.8L124.1 19.3L124.1 140.7L8.7 103.2Z";
const DECAGON = "M80.0 5.0L124.1 19.3L151.3 56.8L151.3 103.2L124.1 140.7L80.0 155.0L35.9 140.7L8.7 103.2L8.7 56.8L35.9 19.3Z";

// A plum blossom, which flowers in the snow: five petals, and a second line inside.
const BLOSSOM = "M47.1 34.7A34.5 34.5 0 0 1 112.9 34.7A34.5 34.5 0 0 1 133.3 97.3A34.5 34.5 0 0 1 80.0 136.0A34.5 34.5 0 0 1 26.7 97.3A34.5 34.5 0 0 1 47.1 34.7Z";
const BLOSSOM_INNER = "M50.3 39.1A31.3 31.3 0 0 1 109.7 39.1A31.3 31.3 0 0 1 128.0 95.6A31.3 31.3 0 0 1 80.0 130.5A31.3 31.3 0 0 1 32.0 95.6A31.3 31.3 0 0 1 50.3 39.1Z";
// The stamens, two to a petal, between the petals and the letters.
const STAMENS = Array.from({ length: 5 }, (_, index) => index * 72);

// Two squares laid across each other: the eight-pointed star that every pattern
// in Islamic tilework is built out from. A pearl on each point.
const STAR_POINTS = Array.from({ length: 8 }, (_, index) => {
  const angle = (index * Math.PI) / 4;
  return [Number((80 + 71 * Math.cos(angle)).toFixed(2)), Number((80 + 71 * Math.sin(angle)).toFixed(2))] as const;
});

// The haveli's own doorway, drawn: the cusps of the opening, the moulding that
// follows them, the gilded bud at the point, and the step it stands on.
const CUSPS =
  "M38 136V90.5L42.44 88.45A9.5 9.5 0 0 1 41.87 71.49A7.66 7.66 0 0 1 47.11 58.85A7.86 7.86 0 0 1 57.58 49.52A7.74 7.74 0 0 1 70.33 44.17Q75.94 39.41 80 37Q84.06 39.41 89.67 44.17A7.74 7.74 0 0 1 102.42 49.52A7.86 7.86 0 0 1 112.89 58.85A7.66 7.66 0 0 1 118.13 71.49A9.5 9.5 0 0 1 117.56 88.45L122 90.5V136";
const CUSPS_OUTER =
  "M30.86 136V90.09L36.05 87.69A11.12 11.12 0 0 1 35.39 67.85A8.96 8.96 0 0 1 41.51 53.07A9.19 9.19 0 0 1 53.77 42.15A9.06 9.06 0 0 1 68.68 35.89Q75.25 30.32 80 27.5Q84.75 30.32 91.32 35.89A9.06 9.06 0 0 1 106.23 42.15A9.19 9.19 0 0 1 118.49 53.07A8.96 8.96 0 0 1 124.61 67.85A11.12 11.12 0 0 1 123.95 87.69L129.14 90.09V136";
const CUSPS_BUD =
  "M80 27.5V22M80 21C76.2 17.8 76.4 11.6 80 6C83.6 11.6 83.8 17.8 80 21ZM77.2 20.4C72 20.8 68.6 17.4 68.4 12.6C72.6 13 75.6 15 76.8 18M82.8 20.4C88 20.8 91.4 17.4 91.6 12.6C87.4 13 84.4 15 83.2 18M24 136H136M18 142H142";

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
  if (kind === "lamps") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          {FLAMES.map(({ turn, size }) => (
            <path
              key={turn}
              className="ws-crest-rule"
              d={FLAME}
              transform={`rotate(${turn} ${ARCH.x} ${ARCH.y}) translate(${ARCH.x} ${ARCH.y - ARCH.r - 4}) scale(${turn < 0 ? -size : size} ${size})`}
            />
          ))}
          <path className="ws-crest-rule" d={ARCH_LINE(ARCH.r)} />
          <path className="ws-crest-rule ws-crest-rule-inner" d={ARCH_LINE(ARCH.r - 5)} />
          <path className="ws-crest-rule" d={ARCH_FOOT} />
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "kolam") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <path className="ws-crest-rule" d={TURNS} />
          {TURN_DOTS.map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} className="ws-crest-pearl" cx={cx} cy={cy} r="2" />
          ))}
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "pergola") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <circle className="ws-crest-rule" cx="80" cy="80" r="57" />
          <path className="ws-crest-rule" d={RUNNING_WAVE} />
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "canopy") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <path className="ws-crest-rule" d={FRONDS} />
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "drape") {
    // A drop on still water.
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <circle className="ws-crest-rule" cx="80" cy="80" r="75" pathLength="100" strokeDasharray="38 12" strokeDashoffset="-6" />
          <circle className="ws-crest-rule" cx="80" cy="80" r="67" pathLength="100" strokeDasharray="44 6" strokeDashoffset="-31" />
          <circle className="ws-crest-rule" cx="80" cy="80" r="58" />
          <circle className="ws-crest-beads" cx="80" cy="80" r="50" pathLength="96" />
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "lattice") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <path className="ws-crest-rule" d={DECAGRAM} />
          <path className="ws-crest-rule ws-crest-rule-inner" d={DECAGON} />
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "moongate") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <path className="ws-crest-rule" d={BLOSSOM} />
          <path className="ws-crest-rule ws-crest-rule-inner" d={BLOSSOM_INNER} />
          {STAMENS.map((turn) => (
            <g key={turn} transform={`rotate(${turn} 80 80)`}>
              <path className="ws-crest-rule" d="M80 38V26M74 39.5L71 30M86 39.5L89 30" />
              <circle className="ws-crest-pearl" cx="80" cy="24" r="2" />
              <circle className="ws-crest-pearl" cx="70.4" cy="28.2" r="1.7" />
              <circle className="ws-crest-pearl" cx="89.6" cy="28.2" r="1.7" />
            </g>
          ))}
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "tracery") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <circle className="ws-crest-rule" cx="80" cy="80" r="76" />
          <circle className="ws-crest-rule ws-crest-rule-inner" cx="80" cy="80" r="72" />
          <circle className="ws-crest-rule" cx="80" cy="80" r="37" />
          {PETALS.map((turn) => (
            <path key={turn} className="ws-crest-rule" d={LIGHT} transform={`rotate(${turn} 80 80)`} />
          ))}
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "pearls") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          {[0, 45].map((turn) => (
            <g key={turn} transform={`rotate(${turn} 80 80)`}>
              <rect className="ws-crest-rule" x="33" y="33" width="94" height="94" />
              <rect className="ws-crest-rule ws-crest-rule-inner" x="38" y="38" width="84" height="84" />
            </g>
          ))}
          {STAR_POINTS.map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} className="ws-crest-pearl" cx={cx} cy={cy} r="3.4" />
          ))}
        </svg>
        <span>{initials}</span>
      </span>
    );
  }
  if (kind === "fresco") {
    return (
      <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <path className="ws-crest-rule" d={CUSPS_OUTER} />
          <path className="ws-crest-rule ws-crest-rule-inner" d={CUSPS} />
          <path className="ws-crest-rule" d={CUSPS_BUD} />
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
