// Colour maths for theme decisions.
//
// This has to run on the server (the public site's shell is a server
// component), so it is deliberately pure and DOM-free. The customizer's
// normalizeToHex helper cannot be reused here: it resolves colours by painting
// them onto a <canvas>, which only exists in the browser.

// Accepts #rgb, #rrggbb and #rrggbbaa (alpha ignored — a theme background is
// composited over the page, so its opaque value is what a guest reads text on).
function parseHex(value: string): { r: number; g: number; b: number } | null {
  const hex = value.trim().replace(/^#/, "");

  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;

  if (hex.length === 3) {
    return {
      r: parseInt(hex[0] + hex[0], 16),
      g: parseInt(hex[1] + hex[1], 16),
      b: parseInt(hex[2] + hex[2], 16),
    };
  }

  if (hex.length === 6 || hex.length === 8) {
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }

  return null;
}

// WCAG relative luminance. Returns 0 (black) to 1 (white).
export function relativeLuminance(value: string): number | null {
  const rgb = parseHex(value);
  if (!rgb) return null;

  const channel = (raw: number) => {
    const c = raw / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

// Whether a page painted in this colour needs the dark-theme treatment.
//
// The threshold sits well below mid-grey: everything the registry ships is
// either near-white (luminance > 0.85) or near-black (< 0.03), so the exact
// cutoff only matters for a colour a couple picks by hand in the customizer.
// 0.22 puts the boundary at roughly a mid-tone jewel colour — a deep emerald or
// burgundy background reads as dark, which is the answer a guest would give.
//
// Fails LIGHT on an unparseable value. Light is the treatment fifteen of the
// sixteen templates want, and the light nav is legible on a light page; getting
// it wrong the other way puts white-on-white text in the header.
export function isDarkColor(value: string | null | undefined): boolean {
  if (!value) return false;
  const luminance = relativeLuminance(value);
  if (luminance === null) return false;
  return luminance < 0.22;
}

// The two inks a solid control can use. Not pure black: #1b1114 is the ink the
// rest of the product uses, and pure black against a warm palette reads as a
// hole rather than as text.
const INK_DARK = "#1b1114";
const INK_LIGHT = "#ffffff";

function contrastRatio(a: number, b: number) {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The readable ink for text sitting ON this background.
 *
 * Deliberately NOT `isDarkColor(bg) ? white : dark`. A luminance threshold
 * answers "is this a dark colour", which is the right question for a page
 * treatment and the wrong one for a single piece of text: near the threshold it
 * picks an ink that is merely on the correct side rather than the ink that is
 * actually more readable. Measured on the shipped palettes, that cost
 * atoll-white's primary (#3d857f) its call to action at 4.32:1 — under the 4.5
 * WCAG asks for body-sized text — while the other ink cleared it.
 *
 * Computing both and taking the winner is also self-correcting for a colour the
 * registry has never seen, which matters because a couple can set any primary
 * they like in the customizer.
 *
 * It cannot work miracles: a true mid-tone tops out near 4.5 against either
 * ink, so this returns the best available rather than a guarantee. Use
 * contrastWithInk() when a caller needs to know how good the best was.
 */
export function readableInkOn(background: string | null | undefined): string {
  const luminance = relativeLuminance(background ?? "");
  // Unparseable falls back to white, matching isDarkColor's light-first bias:
  // the registry's primaries are overwhelmingly deep enough to carry it.
  if (luminance === null) return INK_LIGHT;

  const onDark = contrastRatio(luminance, relativeLuminance(INK_DARK) ?? 0);
  const onLight = contrastRatio(luminance, relativeLuminance(INK_LIGHT) ?? 1);
  return onDark >= onLight ? INK_DARK : INK_LIGHT;
}

/** The contrast the chosen ink actually achieves, for tests and audits. */
export function contrastWithInk(background: string | null | undefined): number {
  const luminance = relativeLuminance(background ?? "");
  if (luminance === null) return 0;
  const ink = readableInkOn(background);
  return contrastRatio(luminance, relativeLuminance(ink) ?? 0);
}

function toHex(rgb: { r: number; g: number; b: number }) {
  const channel = (value: number) => Math.round(value).toString(16).padStart(2, "0");
  return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`;
}

/** `amount` of `from`, the rest `to`. Falls back to `to` on a bad value. */
export function mixColors(from: string, to: string, amount: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  if (!a || !b) return to;
  return toHex({
    r: a.r * amount + b.r * (1 - amount),
    g: a.g * amount + b.g * (1 - amount),
    b: a.b * amount + b.b * (1 - amount),
  });
}

export function contrastBetween(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return 0;
  return contrastRatio(la, lb);
}

/**
 * This colour, moved toward `ink` only as far as it takes to be read on every
 * one of these grounds.
 *
 * A couple can set any colour they like, and their choice is stored: changing a
 * template's defaults never reaches a site that already exists. So legibility
 * is settled here, at render time, for old and new sites alike. A colour that
 * already passes is returned untouched.
 */
export function ensureContrast(color: string, grounds: string[], ink: string, minimum = 4.5): string {
  if (!parseHex(color) || !parseHex(ink)) return color;
  for (let kept = 1; kept > 0; kept -= 0.05) {
    const candidate = kept === 1 ? color : mixColors(color, ink, kept);
    if (grounds.every((ground) => contrastBetween(candidate, ground) >= minimum)) return candidate;
  }
  return ink;
}

/**
 * This colour with more light on it, until it can be read on `ground`.
 *
 * ensureContrast mixes in the ink, which is right for words and wrong for gold:
 * gold mixed with ivory is beige. Scaling every channel keeps the hue and the
 * richness. Only when a channel runs out of room is the rest made up with `ink`.
 *
 * That is for warm thread. A blue scaled up turns electric, and blue thread is
 * silvery, so a cool colour is mixed with the ink after all.
 */
export function lighten(color: string, ground: string, ink: string, minimum = 4.5): string {
  const rgb = parseHex(color);
  if (!rgb) return color;
  if (rgb.b > rgb.r) return ensureContrast(color, [ground], ink, minimum);
  const room = 255 / Math.max(rgb.r, rgb.g, rgb.b, 1);
  let best = color;
  for (let scale = 1; scale <= room; scale += 0.04) {
    best = toHex({ r: rgb.r * scale, g: rgb.g * scale, b: rgb.b * scale });
    if (contrastBetween(best, ground) >= minimum) return best;
  }
  return ensureContrast(best, [ground], ink, minimum);
}
