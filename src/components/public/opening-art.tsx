import type { CSSProperties } from "react";

import { SHAPE_PATHS } from "@/components/public/hero-shapes";
import { KOLAM_DOTS, KOLAM_PATH } from "@/components/public/kolam-path";
import type { HeroShape } from "@/lib/template-registry";
import type { OpeningKind } from "@/lib/template-motion";

// What the invitation opens with, one object per design. Plain shapes here; every
// movement is in wedding-motion.css, so nothing in this file can leave a page
// half open.

const at = (vars: Record<string, string | number>) => vars as CSSProperties;
const round = (value: number) => Number(value.toFixed(1));

const MOON = "M50 12.5a50 50 0 1 1 0 100a50 50 0 1 1 0-100Z";

// Everything round the doorway, out past the edge of any screen.
const WALL = "M-450-450H550V575H-450Z";

const DOORWAY: Partial<Record<OpeningKind, HeroShape>> = {
  doors: "cusped",
  gate: "stepped",
  screen: "keel",
  light: "lancet",
  moon: "moon",
};

// The eight-pointed star of a jali screen: two squares, one turned.
function star(x: number, y: number, r: number) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const reach = i % 2 ? r * 0.765 : r;
    const angle = (Math.PI * i) / 8;
    return `${round(x + reach * Math.cos(angle))} ${round(y + reach * Math.sin(angle))}`;
  });
  return `M${points.join("L")}Z`;
}

const JALI = Array.from({ length: 48 }, (_, i) => star(6.25 + (i % 6) * 17.5, 4 + Math.floor(i / 6) * 17.5, 8.75)).join("");

// The lattice of a Chinese window, bars and small squares; the right leaf mirrors
// the left.
const LATTICE =
  "M5 14V111M45 14V111M5 24H45M5 101H45M13 24V101M37 24V101M13 36H37M13 89H37M5 36H13M37 36H45M5 89H13M37 89H45M20 36V46H30V36M20 89V79H30V89M13 53H37M13 72H37M20 53V72M30 53V72M25 14V24M25 101V111M25 46V53M25 72V79";

// One leaf of a carved door, drawn for the left; the right is its mirror. A
// haveli's upper panel is a small cusped arch, a Gulf door's is square.
const LEAF_FRAME = "M4.5 29H46.5V121.5H4.5ZM4.5 36.5H46.5M4.5 57H46.5M4.5 68H46.5M4.5 114.5H46.5M25.5 68V114.5";
const LEAF_CARVED =
  "M7.5 71H22.5V90H7.5ZM28.5 71H43.5V90H28.5ZM7.5 93H22.5V111.5H7.5ZM28.5 93H43.5V111.5H28.5Z" +
  "M15 74L20 80.5L15 87L10 80.5ZM36 74L41 80.5L36 87L31 80.5ZM15 96L20 102.25L15 108.5L10 102.25ZM36 96L41 102.25L36 108.5L31 102.25Z";
const LEAF_TOP: Partial<Record<OpeningKind, string>> = {
  doors: "M12 54V47.5Q12.5 43.5 16.5 43.2Q17.5 40.6 21.5 40.8Q24 40.2 25.5 38.3Q27 40.2 29.5 40.8Q33.5 40.6 34.5 43.2Q38.5 43.5 39 47.5V54Z",
  gate: "M8 39.5H43V54H8ZM11 42H40V51.5H11ZM25.5 42V51.5",
};
const STUDS = [33, 118].flatMap((y) => Array.from({ length: 8 }, (_, i) => [8 + i * 5, y] as const));

function Doorway({ kind, shape }: { kind: OpeningKind; shape: HeroShape }) {
  const outline = shape === "moon" ? MOON : SHAPE_PATHS[shape];
  const clip = `ws-door-${kind}`;
  return (
    <svg className="ws-door" viewBox="0 0 100 125" fill="none">
      <clipPath id={clip}>
        <path d={outline} />
      </clipPath>
      {/* Lit from the crack between the leaves. */}
      <linearGradient id={`${clip}-wood`} gradientUnits="userSpaceOnUse" x1="0" x2="100" y1="0" y2="0">
        <stop offset="0" stopColor="var(--wood-dark)" />
        <stop offset="0.5" stopColor="var(--wood)" />
        <stop offset="1" stopColor="var(--wood-dark)" />
      </linearGradient>
      <g clipPath={`url(#${clip})`}>
        {kind === "light" ? (
          <g className="ws-door-glass">
            <rect width="100" height="125" />
            <rect width="100" height="125" />
            <path d="M50 0V125M25 20V125M75 20V125M0 52H100M0 76H100M0 100H100M50 30a12 12 0 1 1 0 24a12 12 0 1 1 0-24" />
          </g>
        ) : (
          [0, 1].map((side) => (
            <g key={side} className="ws-door-leaf" data-side={side ? "right" : "left"}>
              <rect x={side ? 50 : 0} width="50" height="125" fill={`url(#${clip}-wood)`} />
              {kind === "screen" || kind === "moon" ? (
                <g clipPath={`url(#${clip}-${side})`}>
                  {kind === "screen" ? (
                    <path d={JALI} />
                  ) : (
                    <path d={LATTICE} transform={side ? "translate(100 0) scale(-1 1)" : undefined} />
                  )}
                </g>
              ) : (
                <g transform={side ? "translate(100 0) scale(-1 1)" : undefined}>
                  <path d={LEAF_FRAME} />
                  <path className="ws-door-carved" d={`${LEAF_CARVED}${LEAF_TOP[kind] ?? ""}`} />
                  {STUDS.map(([x, y]) => (
                    <circle key={`${x}-${y}`} cx={x} cy={y} r="0.85" />
                  ))}
                </g>
              )}
              <path d={side ? "M50 0V125" : "M49.9 0V125"} />
            </g>
          ))
        )}
      </g>
      {kind === "screen" || kind === "moon"
        ? [0, 1].map((side) => (
            <clipPath key={side} id={`${clip}-${side}`}>
              <rect x={side ? 50 : 0} width="50" height="125" />
            </clipPath>
          ))
        : null}
      <path className="ws-door-wall" fillRule="evenodd" d={`${WALL}${outline}`} />
      <path
        className="ws-door-line"
        d={outline}
        pathLength={1}
        transform="translate(50 62.5) scale(1.07 1.056) translate(-50 -62.5)"
      />
    </svg>
  );
}

function Envelope() {
  return (
    <>
      <span className="ws-flap" data-flap="left" />
      <span className="ws-flap" data-flap="right" />
      <span className="ws-flap" data-flap="bottom" />
      <span className="ws-flap" data-flap="top" />
    </>
  );
}

// Two rings of petals, closed over the page like a rose seen from above.
function Bloom() {
  const petal = "M0 24C-58-30-92-150-34-236C-12-262 14-256 34-236C92-150 58-30 0 24Z";
  return (
    <svg className="ws-bloom" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice">
      <linearGradient id="ws-petal" x1="0" x2="0.3" y1="1" y2="0">
        <stop offset="0" stopColor="var(--petal-deep)" />
        <stop offset="0.45" stopColor="var(--petal)" />
        <stop offset="1" stopColor="var(--petal-light)" />
      </linearGradient>
      {[0, 1, 2].map((ring) =>
        Array.from({ length: 8 }, (_, i) => (
          <g key={`${ring}-${i}`} style={at({ "--a": `${i * 45 + ring * 17}deg`, "--n": i * 0.6 + (2 - ring) * 2.6 })}>
            <path
              d={petal}
              fill="url(#ws-petal)"
              transform={`scale(${[1, 0.62, 0.34][ring]})`}
            />
          </g>
        )),
      )}
    </svg>
  );
}

function Lamps() {
  return (
    <svg className="ws-lamps" viewBox="0 0 360 120" fill="none">
      <radialGradient id="ws-lamp-glow">
        <stop offset="0" stopColor="#ffcf7d" stopOpacity="0.85" />
        <stop offset="0.3" stopColor="#f59a38" stopOpacity="0.32" />
        <stop offset="1" stopColor="#f08a2c" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ws-lamp-flame" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#ffb648" />
        <stop offset="0.6" stopColor="#fff0c4" />
        <stop offset="1" stopColor="#f58a2a" />
      </linearGradient>
      {Array.from({ length: 7 }, (_, i) => (
        <g key={i} transform={`translate(${30 + i * 50} ${66 + Math.abs(i - 3) * -4})`}>
          <path className="ws-lamp-dish" d="M-13 10C-10 19 10 19 13 10C7 13-7 13-13 10Z" />
          <g className="ws-lamp-lit" style={at({ "--n": Math.abs(i - 3) })}>
            <circle r="46" fill="url(#ws-lamp-glow)" />
            <path d="M0-19C5-9 7-4 7 2A7 7 0 0 1-7 2C-7-4-4-8 0-19Z" fill="url(#ws-lamp-flame)" />
          </g>
        </g>
      ))}
    </svg>
  );
}

function Kolam() {
  return (
    <svg className="ws-floor" viewBox="0 0 120 120" fill="none">
      {KOLAM_DOTS.map(([x, y], i) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" style={at({ "--n": i })} />
      ))}
      <path d={KOLAM_PATH} pathLength={1} />
      <path className="ws-floor-turned" d={KOLAM_PATH} pathLength={1} transform="rotate(45 60 60) translate(60 60) scale(.72) translate(-60 -60)" />
    </svg>
  );
}

function Wave() {
  // Two lengths of the same swell, so it can travel by one and look unbroken.
  const swell = "M0 40C50 8 100 8 150 34S250 64 300 40S400 8 450 34S550 64 600 40S700 8 750 34S850 64 900 40S1000 8 1050 34S1150 64 1200 40V104H0Z";
  return (
    <>
      {[0, 1, 2].map((layer) => (
        <span key={layer} className="ws-swell" style={at({ "--n": layer })}>
          <svg viewBox="0 0 1200 100" preserveAspectRatio="none">
            <path d={swell} />
          </svg>
        </span>
      ))}
    </>
  );
}

function Branch() {
  const leaves = Array.from({ length: 13 }, (_, i) => {
    const along = i / 12;
    const x = 18 + along * 164;
    const y = 74 - Math.sin(along * Math.PI) * 20 - along * 22;
    const up = i % 2 === 0;
    return { x: round(x), y: round(y), turn: i === 12 ? 66 : round((up ? 22 : 122) - along * 14), i };
  });
  return (
    <svg className="ws-branch" viewBox="0 0 200 100" fill="none">
      <path className="ws-branch-stem" pathLength={1} d="M6 80C50 58 90 44 120 42S170 48 184 52" />
      {leaves.map(({ x, y, turn, i }) => (
        <g key={i} transform={`translate(${x} ${round(y)}) rotate(${turn})`}>
          <path className="ws-branch-leaf" style={at({ "--n": i })} d="M0 0C-5-9-4.5-20 0-28C4.5-20 5-9 0 0Z" />
        </g>
      ))}
    </svg>
  );
}

// One palm frond: a curved rib with its narrow leaflets hanging from it.
const FROND = (() => {
  const parts = ["M0 1.6Q90-46 176-24Q90-44 0-1.6Z"];
  for (let i = 1; i < 30; i += 1) {
    const along = i / 29;
    const x = along * 176;
    const y = -86 * along * (1 - along) - 24 * along * along;
    const length = 62 * Math.sin(0.3 + along * 2.3) + 10;
    for (const side of [-1, 1]) {
      const lean = 1.02 - along * 0.6;
      const [reachX, reachY] = [length * Math.cos(lean), side * length * Math.sin(lean) + length * 0.2];
      const [tipX, tipY] = [x + reachX, y + reachY];
      // Widest a third of the way out, then drawn to a point.
      const [midX, midY] = [x + reachX * 0.4, y + reachY * 0.34];
      parts.push(
        `M${round(x)} ${round(y)}Q${round(midX - 2.4)} ${round(midY + side * 2)} ${round(tipX)} ${round(tipY)}Q${round(midX + 2.6)} ${round(midY - side * 2)} ${round(x + 2.4)} ${round(y)}Z`,
      );
    }
  }
  return parts.join("");
})();

function Fronds() {
  // Where each is rooted, which way it lies over the page, and which way it leaves.
  const placed = [
    [-118, -104, 40, -96],
    [118, -104, 142, 96],
    [-124, -34, 12, -98],
    [124, -30, 170, 98],
    [-122, 40, -10, -96],
    [122, 44, 192, 96],
    [-112, 112, -42, -92],
    [112, 112, 222, 92],
    [-34, -128, 74, -112],
    [36, 130, -104, -112],
    [40, -130, 108, 112],
    [-38, 132, -72, 112],
  ];
  return (
    <svg className="ws-fronds" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice">
      <defs>
        <path id="ws-frond" d={FROND} />
      </defs>
      {placed.map(([x, y, lie, leave], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${lie})`}>
          <g className="ws-frond" style={at({ "--leave": `${leave}deg`, "--n": i })}>
            <use href="#ws-frond" />
          </g>
        </g>
      ))}
    </svg>
  );
}

function Ripple() {
  return (
    <svg className="ws-ripple" viewBox="-100 -100 200 200" fill="none">
      {[0, 1, 2, 3].map((ring) => (
        <circle key={ring} r="30" style={at({ "--n": ring })} />
      ))}
    </svg>
  );
}

// Gold rules drawn across the dark until they cross, a frame round the initials.
function Rules() {
  return (
    <>
      <span className="ws-panel" />
      <span className="ws-panel" />
      <svg className="ws-rules" viewBox="0 0 100 100" fill="none">
        {["M4 16H96", "M96 84H4", "M16 96V4", "M84 4V96"].map((d) => (
          <path key={d} d={d} pathLength={1} />
        ))}
        <path className="ws-rules-inner" d="M19.5 19.5H80.5V80.5H19.5Z" pathLength={1} />
      </svg>
    </>
  );
}

export function OpeningArt({ kind }: { kind: OpeningKind }) {
  const shape = DOORWAY[kind];
  if (shape) return <Doorway kind={kind} shape={shape} />;
  switch (kind) {
    case "envelope":
      return <Envelope />;
    case "bloom":
      return <Bloom />;
    case "lamps":
      return <Lamps />;
    case "kolam":
      return <Kolam />;
    case "wave":
      return <Wave />;
    case "branch":
      return <Branch />;
    case "fronds":
      return <Fronds />;
    case "ripple":
      return <Ripple />;
    case "line":
      return <Rules />;
    default:
      // film and curtain: two panels, and what is drawn between them.
      return (
        <>
          <span className="ws-panel" />
          <span className="ws-panel" />
          <span className="ws-streak" />
        </>
      );
  }
}
