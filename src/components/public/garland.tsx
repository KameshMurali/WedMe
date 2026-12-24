// Roses in the corners of a page, for the design whose stationery is a garland
// (`suite: "garland"`). One spray, turned to face each corner by wedding-suite.css.
// Decoration behind the words: never read aloud, never in the way of a tap.

type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export function Garland({ corners }: { corners: Corner[] }) {
  return (
    <span className="ws-garland" aria-hidden="true">
      {corners.map((corner) => (
        <span key={corner} data-corner={corner} />
      ))}
    </span>
  );
}

/**
 * A toran: the string of marigolds, jasmine and mango leaves hung over a doorway
 * for a wedding (`suite: "toran"`). One length of it, repeated a whole number of
 * times, so it always ends where it is tied.
 */
export function Toran() {
  return <span className="ws-toran" aria-hidden="true" />;
}

/**
 * Brass from a temple (`suite: "lamps"`): oil lamps and bells on their chains,
 * two on either side so the middle is left to the words.
 */
export function HangingLamps() {
  return (
    <span className="ws-hang" aria-hidden="true">
      <span data-brass="lamp" />
      <span data-brass="bell" />
      <span data-brass="bell" />
      <span data-brass="lamp" />
    </span>
  );
}

/** The pair of tall lamps lit before a wedding begins, one each side of its name. */
export function StandingLamps() {
  return (
    <span className="ws-stands" aria-hidden="true">
      <span />
      <span />
    </span>
  );
}

/**
 * The painted wall of a haveli with a gilded doorway in it (`suite: "fresco"`).
 * The doorway is cut out of the picture, so whatever is behind this is seen
 * through it.
 */
export function PaintedArch() {
  return <span className="ws-arch" aria-hidden="true" />;
}

/** The flowered border from the edge of the same wall, as long as it needs to be. */
export function Frieze() {
  return <span className="ws-frieze" aria-hidden="true" />;
}

/** Strings of pearls hung along the top (`suite: "pearls"`), tassel to tassel. */
export function Pearls() {
  return <span className="ws-pearls" aria-hidden="true" />;
}

/** A church's rose window with the sun behind it (`suite: "tracery"`). */
export function RoseWindow() {
  return <span className="ws-rose" aria-hidden="true" />;
}

/** What has been hung over the way in, for a wedding out of doors: flowers, branches or silk. */
export function Bower() {
  return <span className="ws-bower" aria-hidden="true" />;
}

/** Jasmine and roses strung along the top of a doorway (`suite: "kolam"`). */
export function Swag() {
  return <span className="ws-swag" aria-hidden="true" />;
}

/** The kolam on the floor under it: loops of rice flour round a grid of dots. */
export function RiceKolam() {
  return <span className="ws-rice" aria-hidden="true" />;
}

/** A wall of pierced gypsum with the light behind it (`suite: "lattice"`). */
export function Lattice() {
  return <span className="ws-lattice" aria-hidden="true" />;
}

/** A garden's round gate, carved and gilded, with the moon in it (`suite: "moongate"`). */
export function MoonGate() {
  return <span className="ws-gate" aria-hidden="true" />;
}
