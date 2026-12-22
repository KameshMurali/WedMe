import type { SectionType } from "@prisma/client";

// The opening screen of a design.
//
// ONE PHOTOGRAPH, ONE SHAPE, ONE LINE OF TYPE. The names never sit on top of the
// picture: every layout gives the photograph its own place and the words their
// own ground, so any photo a couple uploads stays bright and every word stays
// readable, whatever is in it.
//
//   threshold  the photo inside the tradition's own doorway or window
//   horizon    the photo edge to edge, the words on paper below it
//   night      a lit photo that fades into a dark page
//   plate      the photo mounted like a print, with a keyline
//   edge       a wide photo running off the page, small type, much space
//   canopy     the photo hung across the top, over a field of colour
//   field      colour and words first, the photo beneath or beside
export type HeroLayout = "threshold" | "horizon" | "night" | "plate" | "edge" | "canopy" | "field";
export type HeroShape = "lancet" | "keel" | "cusped" | "stepped" | "moon";
export type HeroGround = "page" | "primary" | "night" | "lacquer" | "sand" | "blush";

// How the celebrations are set out, below the opening screen.
//
//   arcade  each one a band of cloth, its photograph seen through the design's
//           own doorway, on alternating sides
//   reel    each photograph the full width of the page, the words beneath it
//   cards   a printed insert for each one, the way a real invitation comes
export type FestivityLayout = "arcade" | "reel" | "cards";

// The woven border along every deep band, drawn in app/wedding-site.css. Each
// belongs to the cloth, the stonework or the coast its design comes from.
export type WovenBorder =
  | "korvai"
  | "cusped"
  | "khatam"
  | "sadu"
  | "coin"
  | "tracery"
  | "kolam"
  | "bead"
  | "lace"
  | "deco"
  | "wave"
  | "lagoon"
  | "frond"
  | "laurel"
  | "rule"
  | "toran";

type TemplateBody = {
  festivities: FestivityLayout;
  border: WovenBorder;
  // "ceremony" dyes each celebration its own colour (turmeric for a haldi,
  // henna for a mehendi). "house" keeps to the couple's palette throughout.
  dyes: "ceremony" | "house";
};

type TemplateHero = {
  layout: HeroLayout;
  ground: HeroGround;
  shape?: HeroShape;
  figure?: "kolam";
  // How a horizon photo meets the page: a straight edge unless said otherwise,
  // a shallow curve like the lip of a lagoon, or set in from the page's edges.
  edge?: "curve" | "inset";
  // The design's own photograph. It holds the photo's place until the couple add
  // theirs; after that it lies under the invitation card, one screen down.
  photo: string;
  // object-position for that photograph, so a phone keeps the subject in frame.
  focus: string;
  // The same scene uncropped, where `photo` was cut to fit a doorway. It lies
  // under the invitation once the couple's own picture has the opening.
  wide?: { photo: string; focus: string };
};

type TemplateRegistryEntry = {
  key: string;
  name: string;
  description: string;
  mood: string;
  // "free" templates are available on every plan. "premium" ones require
  // Together, Forever, or an admin account — enforced server-side in
  // updateTemplateThemeAction, never only in the UI.
  // The original five stay free so no existing site can lose its design.
  tier: "free" | "premium";
  previewGradient: string;
  heroVariant: "classic" | "split" | "cinematic" | "editorial" | "celebration" | "destination";
  // How the opening screen is composed. See components/public/hero.tsx.
  hero: TemplateHero;
  // Everything after it.
  body: TemplateBody;
  // Drives the page chrome: backdrop, footer panel and header treatment.
  // These used to be switch statements over template keys, written when there
  // were five templates; the eleven added since all fell through to the
  // champagne default, which is why Emerald & Pearl rendered on a warm gold
  // page. A closed union consumed by an exhaustive switch makes that
  // impossible to repeat — adding a template without choosing a chrome is a
  // type error.
  chromeStyle: "wash" | "grid" | "vignette" | "radiant" | "veil" | "horizon";
  cardVariant: "glass" | "soft" | "outline" | "shadow";
  navigationVariant: "pill" | "underline" | "ghost";
  themeDefaults: {
    paletteKey: string;
    headingFontKey: string;
    bodyFontKey: string;
    primaryColor: string;
    accentColor: string;
    backgroundColor: string;
    surfaceColor: string;
    textColor: string;
    mutedColor: string;
    borderRadius: string;
    buttonVariant: string;
    shadowStyle: string;
  };
  supportedSections: SectionType[];
};

export const templateRegistry: TemplateRegistryEntry[] = [
  {
    key: "classic-elegant",
    tier: "free",
    name: "Classic Elegant",
    description: "Your photograph mounted like a print on ivory, with a gold keyline and a refined book serif.",
    mood: "Timeless luxury",
    previewGradient: "linear-gradient(135deg, #fffaf5 0%, #f1e7dc 45%, #d8b98c 100%)",
    heroVariant: "classic",
    hero: {
      layout: "plate",
      ground: "page",
      photo: "/templates/hero/classic-elegant.webp",
      focus: "84% 50%",
    },
    body: { festivities: "cards", border: "bead", dyes: "house" },
    chromeStyle: "wash",
    cardVariant: "glass",
    navigationVariant: "pill",
    themeDefaults: {
      paletteKey: "champagne",
      headingFontKey: "display",
      bodyFontKey: "body",
      primaryColor: "#6e4f35",
      accentColor: "#b88c4a",
      backgroundColor: "#fdf8f3",
      surfaceColor: "#fffaf6",
      textColor: "#2b1a18",
      mutedColor: "#876c65",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "glow",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "floral-romantic",
    tier: "free",
    name: "Floral Romantic",
    description: "Your names on a field of blush, with a rose garden growing up beneath them.",
    mood: "Garden romance",
    previewGradient: "linear-gradient(135deg, #fff8fb 0%, #f9dce5 40%, #f0b3c6 100%)",
    heroVariant: "editorial",
    hero: {
      layout: "field",
      ground: "blush",
      photo: "/templates/hero/floral-romantic.webp",
      focus: "58% 50%",
    },
    body: { festivities: "cards", border: "lace", dyes: "house" },
    chromeStyle: "wash",
    cardVariant: "soft",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "petal",
      headingFontKey: "display",
      bodyFontKey: "body",
      primaryColor: "#7e4b58",
      accentColor: "#d98aa2",
      backgroundColor: "#fff7fa",
      surfaceColor: "#fff9fc",
      textColor: "#3d2730",
      mutedColor: "#88656f",
      borderRadius: "3px",
      buttonVariant: "soft",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "minimal-luxury",
    tier: "free",
    name: "Minimal Luxury",
    description: "Small type, a great deal of space, and one large photograph that runs off the page.",
    mood: "Modern luxury",
    previewGradient: "linear-gradient(135deg, #ffffff 0%, #f1f0ed 50%, #c8c0b4 100%)",
    heroVariant: "split",
    hero: {
      layout: "edge",
      ground: "page",
      photo: "/templates/hero/minimal-luxury.webp",
      focus: "58% 50%",
    },
    body: { festivities: "reel", border: "rule", dyes: "house" },
    chromeStyle: "grid",
    cardVariant: "outline",
    navigationVariant: "ghost",
    themeDefaults: {
      paletteKey: "stone",
      headingFontKey: "roman",
      bodyFontKey: "body",
      primaryColor: "#2f2b28",
      accentColor: "#9f8360",
      backgroundColor: "#fcfbf8",
      surfaceColor: "#ffffff",
      textColor: "#1f1a17",
      mutedColor: "#6e6862",
      borderRadius: "3px",
      buttonVariant: "outline",
      shadowStyle: "none",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "cinematic-modern",
    tier: "free",
    name: "Cinematic Modern",
    description: "A dark page lit by one photograph or film, like the first frame of a picture.",
    mood: "Cinematic celebration",
    previewGradient: "linear-gradient(135deg, #1f1c2c 0%, #3a2f4f 45%, #7f5f89 100%)",
    heroVariant: "cinematic",
    hero: {
      layout: "night",
      ground: "page",
      photo: "/templates/hero/cinematic-modern.webp",
      focus: "62% 50%",
    },
    body: { festivities: "reel", border: "deco", dyes: "house" },
    chromeStyle: "vignette",
    cardVariant: "glass",
    navigationVariant: "pill",
    themeDefaults: {
      paletteKey: "midnight",
      headingFontKey: "luxe",
      bodyFontKey: "body",
      primaryColor: "#f2d4ab",
      accentColor: "#c79559",
      backgroundColor: "#140f18",
      surfaceColor: "#201625",
      textColor: "#f9f3ec",
      mutedColor: "#cdbdb5",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "glow",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "traditional-celebration",
    tier: "free",
    name: "Traditional Celebration",
    description: "Marigold swags hung across the top of a deep rust field, with your names in a bold festive face.",
    mood: "Festive heritage",
    previewGradient: "linear-gradient(135deg, #fff6ec 0%, #f4d8b2 45%, #c45d24 100%)",
    heroVariant: "celebration",
    hero: {
      layout: "canopy",
      ground: "primary",
      photo: "/templates/hero/traditional-celebration.webp",
      focus: "50% 0%",
    },
    body: { festivities: "cards", border: "toran", dyes: "ceremony" },
    chromeStyle: "radiant",
    cardVariant: "shadow",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "saffron",
      headingFontKey: "royal",
      bodyFontKey: "body",
      primaryColor: "#8b3a10",
      accentColor: "#cf7a24",
      backgroundColor: "#fff7ef",
      surfaceColor: "#fffdf8",
      textColor: "#341b14",
      mutedColor: "#7d5b4d",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "temple-gold",
    tier: "premium",
    name: "Temple Gopuram",
    description: "A lamp-lit gopuram and its reflection, fading into night above your names.",
    mood: "South Indian temple",
    previewGradient: "linear-gradient(135deg, #fdf6ec 0%, #e8b98a 40%, #2f6f6b 100%)",
    heroVariant: "celebration",
    hero: {
      layout: "night",
      ground: "night",
      photo: "/templates/hero/temple-gold.webp",
      focus: "77% 50%",
    },
    body: { festivities: "reel", border: "korvai", dyes: "ceremony" },
    chromeStyle: "radiant",
    cardVariant: "shadow",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "gopuram",
      headingFontKey: "roman",
      bodyFontKey: "body",
      primaryColor: "#b4552e",
      accentColor: "#b98a3c",
      backgroundColor: "#fdf6ec",
      surfaceColor: "#fffdf8",
      textColor: "#33211a",
      mutedColor: "#7d6152",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "marigold-festive",
    tier: "premium",
    name: "Haveli Marigold",
    description: "Your photograph seen through a cusped haveli arch on rani pink and gold, and every function in its own colour.",
    mood: "North Indian palace",
    previewGradient: "linear-gradient(135deg, #fdf5ec 0%, #e7bb62 38%, #a3234e 100%)",
    heroVariant: "celebration",
    hero: {
      layout: "threshold",
      ground: "primary",
      shape: "cusped",
      photo: "/templates/hero/marigold-festive-arch.webp",
      focus: "50% 50%",
      wide: { photo: "/templates/hero/marigold-festive.webp", focus: "62% 50%" },
    },
    body: { festivities: "arcade", border: "cusped", dyes: "ceremony" },
    chromeStyle: "radiant",
    cardVariant: "soft",
    navigationVariant: "pill",
    themeDefaults: {
      paletteKey: "haveli",
      headingFontKey: "royal",
      bodyFontKey: "body",
      primaryColor: "#a3234e",
      accentColor: "#c99029",
      backgroundColor: "#fdf5ec",
      surfaceColor: "#fffdf8",
      textColor: "#2e1420",
      mutedColor: "#7f5866",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "glow",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "emerald-pearl",
    tier: "premium",
    name: "Emerald & Pearl",
    description: "A keel-arched window on solid emerald with pearl lettering, free of figures, for a Nikah and Walima.",
    mood: "Islamic elegance",
    previewGradient: "linear-gradient(135deg, #f6fbf8 0%, #cfe6d8 45%, #0f5c46 100%)",
    heroVariant: "editorial",
    hero: {
      layout: "threshold",
      ground: "primary",
      shape: "keel",
      photo: "/templates/hero/emerald-pearl-arch.webp",
      focus: "50% 50%",
      wide: { photo: "/templates/hero/emerald-pearl-wide.webp", focus: "88% 40%" },
    },
    body: { festivities: "arcade", border: "khatam", dyes: "house" },
    chromeStyle: "veil",
    cardVariant: "glass",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "emerald",
      headingFontKey: "roman",
      bodyFontKey: "body",
      primaryColor: "#0f5c46",
      accentColor: "#b99a5b",
      backgroundColor: "#f8fbf9",
      surfaceColor: "#ffffff",
      textColor: "#12241d",
      mutedColor: "#587168",
      borderRadius: "3px",
      buttonVariant: "outline",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "chapel-ivory",
    tier: "premium",
    name: "Chapel Ivory",
    description: "A lancet window of light on ivory, quiet and symmetrical, for a church ceremony and reception.",
    mood: "Christian classic",
    previewGradient: "linear-gradient(135deg, #fcfcfa 0%, #e4e7ee 45%, #46618f 100%)",
    heroVariant: "classic",
    hero: {
      layout: "threshold",
      ground: "page",
      shape: "lancet",
      photo: "/templates/hero/chapel-ivory.webp",
      focus: "75% 50%",
    },
    body: { festivities: "arcade", border: "tracery", dyes: "house" },
    chromeStyle: "veil",
    cardVariant: "outline",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "chapel",
      headingFontKey: "luxe",
      bodyFontKey: "body",
      primaryColor: "#3d5680",
      accentColor: "#8f9bb3",
      backgroundColor: "#fcfcfb",
      surfaceColor: "#ffffff",
      textColor: "#1e2430",
      mutedColor: "#6b7280",
      borderRadius: "3px",
      buttonVariant: "outline",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "crimson-gold",
    tier: "premium",
    name: "Crimson & Gold",
    description: "A round moon gate on lacquer crimson with a gold ring, for tea ceremonies and banquet evenings.",
    mood: "Chinese moon gate",
    previewGradient: "linear-gradient(135deg, #fff7f4 0%, #f0c9a0 40%, #b3121e 100%)",
    heroVariant: "cinematic",
    hero: {
      layout: "threshold",
      ground: "lacquer",
      shape: "moon",
      photo: "/templates/hero/crimson-gold.webp",
      focus: "72% 50%",
    },
    body: { festivities: "arcade", border: "coin", dyes: "house" },
    chromeStyle: "radiant",
    cardVariant: "shadow",
    navigationVariant: "pill",
    themeDefaults: {
      paletteKey: "crimson",
      headingFontKey: "sc",
      bodyFontKey: "body",
      primaryColor: "#b3121e",
      accentColor: "#c9a227",
      backgroundColor: "#fffaf7",
      surfaceColor: "#fffdfb",
      textColor: "#2a1010",
      mutedColor: "#7d5350",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "glow",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "desert-neutral",
    tier: "premium",
    name: "Desert Neutral",
    description: "A stepped doorway on warm sand, oud brown and muted brass, for Khaleeji and wider Arabic celebrations.",
    mood: "Arabic understatement",
    previewGradient: "linear-gradient(135deg, #fdfaf5 0%, #e6d7c1 45%, #6f5137 100%)",
    heroVariant: "editorial",
    hero: {
      layout: "threshold",
      ground: "sand",
      shape: "stepped",
      photo: "/templates/hero/desert-neutral.webp",
      focus: "51% 50%",
    },
    body: { festivities: "arcade", border: "sadu", dyes: "house" },
    chromeStyle: "horizon",
    cardVariant: "glass",
    navigationVariant: "ghost",
    themeDefaults: {
      paletteKey: "oud",
      headingFontKey: "arabic",
      bodyFontKey: "body",
      primaryColor: "#6f5137",
      accentColor: "#a98756",
      backgroundColor: "#fdfbf7",
      surfaceColor: "#fffefb",
      textColor: "#241a12",
      mutedColor: "#7a6a58",
      borderRadius: "3px",
      buttonVariant: "outline",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "kolam-blush",
    tier: "premium",
    name: "Kolam Blush",
    description: "A kolam drawn in one line above your names on deep rose, a printed card for each function, and a face made for Tamil script.",
    mood: "Tamil invitation",
    previewGradient: "linear-gradient(135deg, #f6f1ec 0%, #e3d7cd 45%, #c2687f 100%)",
    heroVariant: "editorial",
    hero: {
      layout: "field",
      ground: "lacquer",
      figure: "kolam",
      photo: "/templates/hero/kolam-blush.webp",
      focus: "80% 50%",
    },
    body: { festivities: "cards", border: "kolam", dyes: "ceremony" },
    chromeStyle: "wash",
    cardVariant: "soft",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "blush-kolam",
      // Tamil face, so a couple can set their names in Tamil script and have
      // them render. Every other template is Latin-only by default.
      headingFontKey: "tamil",
      bodyFontKey: "body",
      primaryColor: "#9d4a60",
      accentColor: "#93ab8a",
      backgroundColor: "#f6f1ec",
      surfaceColor: "#fdfaf7",
      textColor: "#3a2b28",
      mutedColor: "#74635e",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "shoreline-blue",
    tier: "premium",
    name: "Shoreline Blue",
    description: "Your view edge to edge, with your names in Aegean blue on white beneath it.",
    mood: "Mediterranean coast",
    previewGradient: "linear-gradient(135deg, #f7fbfd 0%, #bcd8e6 42%, #1d5d86 100%)",
    heroVariant: "destination",
    hero: {
      layout: "horizon",
      ground: "page",
      photo: "/templates/hero/shoreline-blue.webp",
      focus: "86% 50%",
    },
    body: { festivities: "reel", border: "wave", dyes: "house" },
    chromeStyle: "veil",
    cardVariant: "glass",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "aegean",
      headingFontKey: "roman",
      bodyFontKey: "body",
      primaryColor: "#1d5d86",
      accentColor: "#3f93b8",
      backgroundColor: "#f8fbfd",
      surfaceColor: "#ffffff",
      textColor: "#12242e",
      mutedColor: "#5c7684",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "olive-grove",
    tier: "premium",
    name: "Olive Grove",
    description: "Your view set into wheat-coloured paper like a landscape on a wall, with your names centred beneath it.",
    mood: "Tuscan countryside",
    previewGradient: "linear-gradient(135deg, #fdfaf2 0%, #ddd0ac 44%, #6d7546 100%)",
    heroVariant: "destination",
    hero: {
      layout: "horizon",
      edge: "inset",
      ground: "page",
      photo: "/templates/hero/olive-grove.webp",
      focus: "64% 50%",
    },
    body: { festivities: "cards", border: "laurel", dyes: "house" },
    chromeStyle: "horizon",
    cardVariant: "soft",
    navigationVariant: "underline",
    themeDefaults: {
      paletteKey: "olive",
      headingFontKey: "display",
      bodyFontKey: "body",
      primaryColor: "#6d7546",
      accentColor: "#b08d46",
      backgroundColor: "#fdfaf3",
      surfaceColor: "#fffefa",
      textColor: "#2c2a1d",
      mutedColor: "#77725c",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "palm-and-teak",
    tier: "premium",
    name: "Palm & Teak",
    description: "A tropical sunset above a panel of deep palm green, for Bali, Kerala or Thailand.",
    mood: "Tropical evening",
    previewGradient: "linear-gradient(135deg, #fdf7f1 0%, #e0b384 42%, #2f4a3c 100%)",
    heroVariant: "destination",
    hero: {
      layout: "horizon",
      ground: "primary",
      photo: "/templates/hero/palm-and-teak.webp",
      focus: "34% 50%",
    },
    body: { festivities: "reel", border: "frond", dyes: "house" },
    chromeStyle: "horizon",
    cardVariant: "shadow",
    navigationVariant: "pill",
    themeDefaults: {
      paletteKey: "palm",
      headingFontKey: "display",
      bodyFontKey: "body",
      primaryColor: "#2f4a3c",
      accentColor: "#c98a4b",
      backgroundColor: "#fdf8f2",
      surfaceColor: "#fffdf9",
      textColor: "#20211c",
      mutedColor: "#6f7168",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
  {
    key: "atoll-white",
    tier: "premium",
    name: "Atoll White",
    description: "A curve of lagoon with bright white space beneath it, for a beach or overwater ceremony.",
    mood: "Island lagoon",
    previewGradient: "linear-gradient(135deg, #fbfdfd 0%, #cfe8e6 44%, #4d9c96 100%)",
    heroVariant: "destination",
    hero: {
      layout: "horizon",
      edge: "curve",
      ground: "page",
      photo: "/templates/hero/atoll-white.webp",
      focus: "74% 50%",
    },
    body: { festivities: "reel", border: "lagoon", dyes: "house" },
    chromeStyle: "veil",
    cardVariant: "glass",
    navigationVariant: "ghost",
    themeDefaults: {
      paletteKey: "atoll",
      headingFontKey: "roman",
      bodyFontKey: "body",
      // Darkened 3% from #3d857f. That original is a mid-tone that cannot carry
    // readable text against EITHER ink — white scores 4.32:1 and near-black
    // 3.95:1, both under the 4.5 WCAG asks for body-sized text — so its call to
    // action was unreadable whatever the button did. This is the smallest
    // change that clears it (4.55:1 on white) and is not perceptible beside the
    // original. It is a default; a couple can still pick anything in the
    // customizer, which is why readableInkOn() exists as well.
    primaryColor: "#35756f",
      accentColor: "#8cc2bc",
      backgroundColor: "#fafdfd",
      surfaceColor: "#ffffff",
      textColor: "#1b2b2a",
      mutedColor: "#5c7976",
      borderRadius: "3px",
      buttonVariant: "solid",
      shadowStyle: "card",
    },
    supportedSections: [
      "HERO",
      "STORY",
      "EVENTS",
      "SCHEDULE",
      "TIDBITS",
      "DRESS_CODE",
      "EXPERIENCE",
      "GALLERY",
      "VIDEOS",
      "REGISTRY",
      "RSVP",
      "MEMORIES",
      "MESSAGES",
    ],
  },
];

// Premium templates require a paid plan. Unknown keys are treated as premium
// (fail-closed) so a typo can never silently hand out a paid design.
export function isPremiumTemplate(templateKey: string): boolean {
  const template = templateRegistry.find((entry) => entry.key === templateKey);
  return template ? template.tier === "premium" : true;
}

export function findTemplateByKey(templateKey: string) {
  return (
    templateRegistry.find((template) => template.key === templateKey) ?? templateRegistry[0]
  );
}
