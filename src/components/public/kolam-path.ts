// The kolam's geometry, in a file with no "use client" so that a server
// component can draw it as plain SVG.
export const KOLAM_PATH =
  "M60 60 C40 50 40 18 60 12 C80 18 80 50 60 60 Z " +
  "M60 60 C70 40 102 40 108 60 C102 80 70 80 60 60 Z " +
  "M60 60 C80 70 80 102 60 108 C40 102 40 70 60 60 Z " +
  "M60 60 C50 80 18 80 12 60 C18 40 50 40 60 60 Z";

export const KOLAM_DOTS = [
  [60, 60],
  [60, 24],
  [96, 60],
  [60, 96],
  [24, 60],
];
