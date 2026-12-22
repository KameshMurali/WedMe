import type { HeroShape } from "@/lib/template-registry";

// The five openings a photograph can be seen through. Each is the outline of a
// real doorway or window from the tradition the design belongs to: a chapel
// lancet, an Islamic keel arch, a cusped haveli arch, a stepped Gulf doorway,
// and a Chinese moon gate. Drawn on a 100 x 125 field (the moon on 100 x 100).
export const SHAPE_PATHS: Record<Exclude<HeroShape, "moon">, string> = {
  lancet: "M0 125V52.5C0 25 25 8.75 50 0C75 8.75 100 25 100 52.5V125Z",
  keel: "M0 125V45C0 25 16 18.75 30 13.75C42 9.4 47 5 50 0C53 5 58 9.4 70 13.75C84 18.75 100 25 100 45V125Z",
  cusped:
    "M0 125V42.5Q2 30 12 29.4Q13 18.75 25 18.1Q29 8.75 40 8.75Q47 6.25 50 0Q53 6.25 60 8.75Q71 8.75 75 18.1Q87 18.75 88 29.4Q98 30 100 42.5V125Z",
  stepped: "M0 125V15H9V7.5H18V0H82V7.5H91V15H100V125Z",
};

export function ShapeClip({ shape }: { shape: HeroShape }) {
  if (shape === "moon") return null;
  return (
    <svg width="0" height="0" className="ws-defs" aria-hidden="true">
      <defs>
        <clipPath id={`ws-shape-${shape}`} clipPathUnits="objectBoundingBox">
          <path d={SHAPE_PATHS[shape]} transform="scale(.01 .008)" />
        </clipPath>
      </defs>
    </svg>
  );
}

// The same line again, a little outside the photograph, drawn once on arrival.
export function ShapeOutline({ shape }: { shape: HeroShape }) {
  if (shape === "moon") {
    return (
      <svg className="ws-outline" viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="53.4" pathLength={1} />
      </svg>
    );
  }
  return (
    <svg className="ws-outline" viewBox="0 0 100 125" fill="none" aria-hidden="true">
      <path
        d={SHAPE_PATHS[shape]}
        pathLength={1}
        transform="translate(50 62.5) scale(1.068 1.055) translate(-50 -62.5)"
      />
    </svg>
  );
}

// The shape as a small mark: the footer, and the cover the invitation opens
// with. Designs with no opening of their own use a plain diamond.
export function ShapeMark({ shape, className }: { shape?: HeroShape; className?: string }) {
  if (shape === "moon") {
    return (
      <svg className={className} viewBox="-2 -2 104 104" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="50" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="-3 -3 106 131" fill="none" aria-hidden="true">
      <path d={shape ? SHAPE_PATHS[shape] : "M50 12 88 62.5 50 113 12 62.5Z"} />
    </svg>
  );
}
