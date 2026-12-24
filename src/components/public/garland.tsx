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
