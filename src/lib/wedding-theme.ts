import type { CSSProperties } from "react";

import { contrastBetween, ensureContrast, isDarkColor, lighten, mixColors, readableInkOn } from "@/lib/color";
import { findTemplateByKey, type HeroGround } from "@/lib/template-registry";
import type { SiteSnapshot } from "@/types";

type Theme = SiteSnapshot["theme"];

// The ground of each opening screen, worked out from the couple's own palette
// so a colour they change in the customizer carries through. Everything set on
// top of that ground is then chosen to be readable on it, whatever it is.
function heroGround(ground: HeroGround, theme: Theme): string {
  switch (ground) {
    case "page":
      return theme.backgroundColor;
    case "primary":
      // Graded, not flat: a colour chosen for a button is too bright for a wall.
      return mixColors(theme.primaryColor, "#0d0a09", 0.56);
    case "night":
      return mixColors(theme.primaryColor, "#0f0b10", 0.13);
    case "lacquer":
      return mixColors(theme.primaryColor, "#12080a", 0.56);
    case "sand":
      return mixColors(theme.accentColor, theme.backgroundColor, 0.2);
    case "blush":
      return mixColors(theme.accentColor, theme.backgroundColor, 0.17);
  }
}

export function heroStyle(ground: HeroGround, theme: Theme): CSSProperties {
  const base = heroGround(ground, theme);
  // Light words only where light words can be read. A mid-tone ground, which a
  // couple can reach by choosing a pale main colour, takes dark ones.
  const dark = contrastBetween("#ffffff", base) >= 4.5;
  const ink = dark
    ? ensureContrast(mixColors("#ffffff", theme.accentColor, 0.9), [base], "#ffffff", 7)
    : ensureContrast(theme.textColor, [base], readableInkOn(base), 7);
  const button = dark ? ink : theme.primaryColor;
  return {
    "--hero-ground": base,
    "--hero-ink": ink,
    "--hero-soft": ensureContrast(mixColors(ink, base, 0.78), [base], ink, 4.5),
    "--hero-line": ensureContrast(theme.accentColor, [base], ink, 2.6),
    // The small word between the names: large, but still a word to be read.
    "--hero-joiner": ensureContrast(theme.accentColor, [base], ink, 4),
    "--hero-link": dark ? ink : ensureContrast(theme.primaryColor, [base], ink, 4.5),
    "--hero-btn": button,
    "--hero-btn-ink": readableInkOn(button),
  } as CSSProperties;
}

// The one dark tone on the page, kept for its last screen: the couple's own main
// colour taken nearly to black, the way a film is graded. Close enough to black
// to sit under any photograph, far enough from it to belong to this palette.
function deepGround(theme: Theme): string {
  if (isDarkColor(theme.backgroundColor)) return mixColors(theme.backgroundColor, "#000000", 0.72);
  let ground = theme.primaryColor;
  if (findTemplateByKey(theme.templateKey).body.deep === "rich") {
    // The colour itself, in the shade: a rose at night, not a black page.
    for (let kept = 0.72; kept > 0.12 && contrastBetween("#ffffff", ground) < 10.5; kept -= 0.04) {
      ground = mixColors(theme.primaryColor, "#25090f", kept);
    }
    return ground;
  }
  for (let kept = 0.6; kept > 0.12 && contrastBetween("#ffffff", ground) < 15; kept -= 0.04) {
    ground = mixColors(theme.primaryColor, "#0d0a09", kept);
  }
  return ground;
}

/** The same tokens again, for what stands on that tone (.ws-deep). */
export function deepTokens(theme: Theme): Record<string, string> {
  const ground = deepGround(theme);
  const raised = mixColors("#ffffff", ground, 0.05);
  const grounds = [ground, raised];
  const ink = ensureContrast(mixColors("#fffaf0", theme.accentColor, 0.93), grounds, "#ffffff", 7);
  const thread = lighten(theme.accentColor, raised, ink, 4.6);
  return {
    "--deep": ground,
    "--deep-raised": raised,
    "--deep-ink": ink,
    "--deep-soft": ensureContrast(mixColors(ink, ground, 0.76), grounds, ink, 4.8),
    "--deep-thread": thread,
    "--deep-thread-ink": readableInkOn(thread),
  };
}

/** The whole site's tokens, published once on the outermost element. */
export function siteStyle(theme: Theme): CSSProperties {
  const tint = mixColors(theme.accentColor, theme.backgroundColor, 0.1);
  const grounds = [theme.backgroundColor, theme.surfaceColor, tint];
  return {
    "--background": theme.backgroundColor,
    "--surface": theme.surfaceColor,
    "--tint": tint,
    "--text": ensureContrast(theme.textColor, grounds, readableInkOn(theme.backgroundColor), 7),
    // Moved toward the text colour only if it falls short of being readable.
    "--muted": ensureContrast(theme.mutedColor, grounds, theme.textColor, 4.8),
    "--primary": theme.primaryColor,
    // The ink a solid button needs in order to be readable ON --primary. A
    // couple can pick any primary, so it has to follow the colour.
    "--primary-ink": readableInkOn(theme.primaryColor),
    // --primary as WORDS on the page rather than as a filled button.
    "--primary-text": ensureContrast(theme.primaryColor, grounds, theme.textColor, 4.5),
    "--accent": theme.accentColor,
    "--accent-line": ensureContrast(theme.accentColor, [theme.backgroundColor], theme.textColor, 2),
    ...deepTokens(theme),
    "--radius": theme.borderRadius,
    "--font-heading-face": headingFontFace(theme.headingFontKey),
    "--font-body-face": bodyFontFace(theme.bodyFontKey),
  } as CSSProperties;
}

// Resolves a stored font key to a stack. The tradition's own script sits BEHIND
// a Latin face: names in Latin letters set in a face drawn for them, and any
// Tamil or Arabic in the same line falls through to the script face glyph by
// glyph. Unknown keys get the default, so a stale key can never break a page.
export function headingFontFace(key: string | null | undefined): string {
  switch (key) {
    case "luxe":
      return "var(--font-cinzel), var(--font-marcellus)";
    case "roman":
      return "var(--font-marcellus)";
    case "royal":
      return "var(--font-rozha)";
    case "tamil":
      return "var(--font-marcellus), var(--font-tamil)";
    case "arabic":
      return "var(--font-marcellus), var(--font-arabic)";
    case "sc":
      return "var(--font-sc)";
    default:
      return "var(--font-cormorant)";
  }
}

function bodyFontFace(key: string | null | undefined): string {
  if (key === "tamil") return "var(--font-manrope), var(--font-tamil)";
  if (key === "arabic") return "var(--font-manrope), var(--font-arabic)";
  if (key === "sc") return "var(--font-manrope), var(--font-sc)";
  return "var(--font-manrope)";
}
