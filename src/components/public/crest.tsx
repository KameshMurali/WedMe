// The couple's monogram: their initials inside a laurel, the mark a stationer
// would cut once and press onto every piece in the suite.
//
// Decoration, always beside the names in full, so it is never read aloud.

const LEAVES = 11;
const RING = 58;

// One leaf, pointing right from its own stem.
const LEAF = "M0 0C2.6-3.7 8.2-4.4 12.6-1.2 8.8 1.9 3.4 2.6 0 0Z";

/** Leaves climbing one side of the ring, smallest at the tip. */
function branch(side: 1 | -1) {
  return Array.from({ length: LEAVES }, (_, step) => {
    const inner = step % 2 === 1;
    // From just off the foot of the ring to just short of the top.
    const angle = 90 - side * (9 + step * 13.4);
    const radians = (angle * Math.PI) / 180;
    const x = 70 + RING * Math.cos(radians);
    const y = 70 + RING * Math.sin(radians);
    const along = angle - side * 90;
    const turn = along + side * (inner ? 30 : -30);
    const size = (1 - step * 0.035).toFixed(3);
    return `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${turn.toFixed(1)}) scale(${size})`;
  });
}

const BRANCHES = [...branch(1), ...branch(-1)];

// The stem under the leaves: the ring, left open at the top.
const STEM = (() => {
  const point = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return `${(70 + RING * Math.cos(radians)).toFixed(2)} ${(70 + RING * Math.sin(radians)).toFixed(2)}`;
  };
  return `M${point(-46)}A${RING} ${RING} 0 1 1 ${point(-134)}`;
})();

export function Crest({ initials, className }: { initials: string; className?: string }) {
  if (!initials) return null;
  return (
    <span className={className ? `ws-crest ${className}` : "ws-crest"} aria-hidden="true">
      <svg viewBox="0 0 140 140" fill="none">
        <path className="ws-crest-stem" d={STEM} />
        {BRANCHES.map((transform) => (
          <path key={transform} className="ws-crest-leaf" d={LEAF} transform={transform} />
        ))}
      </svg>
      <span>{initials}</span>
    </span>
  );
}
