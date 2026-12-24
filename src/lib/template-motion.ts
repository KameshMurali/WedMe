// How each design moves.
//
// THREE THINGS PER DESIGN, AND EACH IS THE DESIGN'S OWN MATERIAL. The opening is
// the object the tradition would open (a haveli door, a moon gate, an envelope);
// the air is what would really be floating in that place (petals under a rose
// wall, sparks over temple lamps); and the photographs further down are uncovered
// in the same shape the page opened with. Nothing is shared between two designs
// that a guest would notice as the same effect with another colour on it.

export type OpeningKind =
  | "envelope"
  | "bloom"
  | "line"
  | "film"
  | "curtain"
  | "lamps"
  | "doors"
  | "screen"
  | "light"
  | "moon"
  | "gate"
  | "kolam"
  | "wave"
  | "branch"
  | "fronds"
  | "ripple";

export type AirKind =
  | "candle"
  | "roses"
  | "dust"
  | "bokeh"
  | "marigold"
  | "sparks"
  | "gold"
  | "fireflies"
  | "sunbeam"
  | "embers"
  | "stars"
  | "jasmine"
  | "bougainvillea"
  | "pollen"
  | "dusk"
  | "glints";

export type UnveilKind =
  | "mount"
  | "bloom"
  | "slide"
  | "film"
  | "curtain"
  | "rise"
  | "arch"
  | "moon"
  | "steps"
  | "wave";

export type TemplateMotion = { opening: OpeningKind; air: AirKind; unveil: UnveilKind };

const MOTION: Record<string, TemplateMotion> = {
  "classic-elegant": { opening: "envelope", air: "candle", unveil: "mount" },
  "floral-romantic": { opening: "bloom", air: "roses", unveil: "bloom" },
  "minimal-luxury": { opening: "line", air: "dust", unveil: "slide" },
  "cinematic-modern": { opening: "film", air: "bokeh", unveil: "film" },
  "traditional-celebration": { opening: "curtain", air: "marigold", unveil: "curtain" },
  "temple-gold": { opening: "lamps", air: "sparks", unveil: "rise" },
  "marigold-festive": { opening: "doors", air: "gold", unveil: "arch" },
  "emerald-pearl": { opening: "screen", air: "fireflies", unveil: "arch" },
  "chapel-ivory": { opening: "light", air: "sunbeam", unveil: "arch" },
  "crimson-gold": { opening: "moon", air: "embers", unveil: "moon" },
  "desert-neutral": { opening: "gate", air: "stars", unveil: "steps" },
  "kolam-blush": { opening: "kolam", air: "jasmine", unveil: "mount" },
  "shoreline-blue": { opening: "wave", air: "bougainvillea", unveil: "wave" },
  "olive-grove": { opening: "branch", air: "pollen", unveil: "slide" },
  "palm-and-teak": { opening: "fronds", air: "dusk", unveil: "rise" },
  "atoll-white": { opening: "ripple", air: "glints", unveil: "wave" },
};

export function motionFor(templateKey: string): TemplateMotion {
  return MOTION[templateKey] ?? MOTION["classic-elegant"];
}

const PETALS = new Set<AirKind>(["roses", "marigold", "jasmine", "bougainvillea"]);

/** Petals fall across the whole opening screen; lights stay in the photograph. */
export function airFalls(kind: AirKind) {
  return PETALS.has(kind);
}

// ---------------------------------------------------------------------------
// The living photographs.
//
// Each design's own picture has something in it that moves in life: a flame, a
// pond, a palm. These say where, in fractions of the picture (0,0 is top left),
// and components/public/living-photo.tsx moves those parts and nothing else. A
// couple's own photograph is never touched: nobody's face should ripple.
// ---------------------------------------------------------------------------

type Zone = [left: number, top: number, right: number, bottom: number];

export type LivingScene = {
  // Water moves sideways in thin bands, wider towards the viewer. `blue` keeps
  // it to blue pixels, for a sea with rocks in it; `under` keeps it above a
  // slanting line y = under[0] + under[1] * x, for lamps standing in front.
  water?: { zone: Zone; amount: number; blue?: boolean; under?: [number, number] };
  // Leaves, cloth and lanterns move about the point they hang from.
  sway?: Array<{ zone: Zone; from: [number, number]; amount: number; speed: number }>;
  // Everything already burning in the picture flickers, and so does its glow.
  fire?: number;
  // Daylight coming and going, and shafts of it.
  cloud?: number;
  rays?: number;
};

export const LIVING_SCENES: Record<string, LivingScene> = {
  "/templates/hero/classic-elegant.webp": { fire: 0.9 },
  "/templates/hero/floral-romantic.webp": {
    sway: [
      { zone: [0.2, 0.28, 0.82, 0.68], from: [0.55, 0.3], amount: 0.005, speed: 0.8 },
      { zone: [0, 0.42, 0.26, 1], from: [0.12, 1], amount: 0.008, speed: 0.9 },
      { zone: [0.64, 0.44, 1, 1], from: [0.84, 1], amount: 0.008, speed: 1.05 },
    ],
    cloud: 0.1,
  },
  // Strings of jasmine and long cloth in a still hall: they barely move.
  "/templates/hero/minimal-luxury-mandap.webp": {
    sway: [
      { zone: [0.53, 0.33, 0.64, 0.84], from: [0.58, 0.33], amount: 0.0035, speed: 0.6 },
      { zone: [0.78, 0.31, 0.86, 0.86], from: [0.82, 0.31], amount: 0.0035, speed: 0.7 },
    ],
    cloud: 0.35,
  },
  "/templates/hero/minimal-luxury-aisle.webp": {
    sway: [
      { zone: [0.48, 0, 0.82, 0.48], from: [0.66, 0], amount: 0.004, speed: 0.6 },
      { zone: [0.13, 0.04, 0.24, 0.88], from: [0.18, 0.04], amount: 0.004, speed: 0.5 },
    ],
    cloud: 0.3,
  },
  // The pool in front of the mandap, and every candle along it.
  "/templates/hero/cinematic-modern-palace.webp": {
    water: { zone: [0.3, 0.68, 0.7, 1], amount: 0.0016 },
    fire: 0.8,
  },
  "/templates/hero/cinematic-modern-aisle.webp": { fire: 1 },
  "/templates/hero/traditional-celebration-mandap.webp": { fire: 0.85 },
  "/templates/hero/traditional-celebration.webp": {
    sway: [
      { zone: [0.02, 0.2, 0.98, 0.98], from: [0.5, 0.02], amount: 0.006, speed: 0.7 },
    ],
    fire: 0.8,
  },
  "/templates/hero/temple-gold.webp": {
    water: { zone: [0, 0.52, 1, 1], amount: 0.006, under: [0.5, 0.56] },
    fire: 0.85,
  },
  // The pool of marigolds, and the strings of them along the balconies. No fire:
  // in daylight it would take the flowers for flames.
  "/templates/hero/marigold-festive-courtyard.webp": {
    water: { zone: [0.34, 0.68, 0.66, 0.86], amount: 0.0014 },
    sway: [
      { zone: [0.26, 0.33, 0.36, 0.52], from: [0.31, 0.33], amount: 0.004, speed: 0.7 },
      { zone: [0.65, 0.33, 0.76, 0.52], from: [0.7, 0.33], amount: 0.004, speed: 0.8 },
    ],
    cloud: 0.14,
  },
  // The pool, its candles, and the lanterns in the arch.
  "/templates/hero/emerald-pearl-pavilion.webp": { water: { zone: [0.3, 0.7, 0.72, 1], amount: 0.0022 }, fire: 0.8 },
  "/templates/hero/chapel-ivory-aisle.webp": { cloud: 0.2, rays: 0.3 },
  // The lanterns along the eaves, and the candles on the tea table.
  "/templates/hero/crimson-gold-courtyard.webp": { fire: 0.7, cloud: 0.08 },
  // The lanterns, and the palms either side of the wind tower.
  "/templates/hero/desert-neutral-majlis.webp": {
    sway: [
      { zone: [0.13, 0.24, 0.42, 0.44], from: [0.27, 0.42], amount: 0.003, speed: 0.6 },
      { zone: [0.58, 0.24, 0.87, 0.44], from: [0.73, 0.42], amount: 0.003, speed: 0.7 },
    ],
    fire: 0.7,
  },
  // The two plantains at the front, and the lamps by the kolam.
  "/templates/hero/kolam-blush-courtyard.webp": {
    sway: [
      { zone: [0, 0.38, 0.26, 0.6], from: [0.16, 0.66], amount: 0.005, speed: 0.8 },
      { zone: [0.7, 0.38, 1, 0.6], from: [0.84, 0.66], amount: 0.005, speed: 0.7 },
    ],
    fire: 0.6,
    rays: 0.12,
  },
  "/templates/hero/shoreline-blue.webp": {
    water: { zone: [-0.1, 0.36, 0.5, 0.95], amount: 0.0035, blue: true },
    sway: [{ zone: [0.2, 0.68, 1.1, 1.1], from: [0.62, 1.1], amount: 0.006, speed: 1.1 }],
  },
  "/templates/hero/olive-grove.webp": {
    sway: [
      { zone: [0, 0.38, 0.6, 1], from: [0.3, 1], amount: 0.006, speed: 0.9 },
      { zone: [0.58, 0.14, 0.88, 0.5], from: [0.72, 0.52], amount: 0.006, speed: 0.7 },
    ],
    cloud: 0.16,
    rays: 0.12,
  },
  "/templates/hero/palm-and-teak.webp": {
    water: { zone: [0.52, 0.56, 1, 0.76], amount: 0.003 },
    sway: [
      { zone: [0.53, 0, 0.78, 0.46], from: [0.62, 0.6], amount: 0.014, speed: 0.85 },
      { zone: [-0.1, -0.1, 0.54, 0.34], from: [0.28, 0.42], amount: 0.013, speed: 0.7 },
      { zone: [0.6, 0.76, 1, 1.1], from: [0.8, 1.05], amount: 0.01, speed: 1 },
    ],
    cloud: 0.08,
  },
  "/templates/hero/atoll-white.webp": {
    water: { zone: [0.42, 0.37, 1.1, 0.56], amount: 0.003, blue: true },
    sway: [{ zone: [-0.1, -0.1, 0.5, 0.46], from: [0.1, 0.55], amount: 0.01, speed: 0.85 }],
    cloud: 0.1,
  },
};
