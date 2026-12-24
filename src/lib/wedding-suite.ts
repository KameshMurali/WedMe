import { findTemplateByKey } from "@/lib/template-registry";
import { dayKey, initialsOf } from "@/lib/wedding-format";
import type { SiteSnapshot } from "@/types";

/** What a design with its own set of stationery needs on each piece of it. */
export type Suite = {
  // Which set it is. The markup is shared; each is drawn in wedding-suite.css.
  kind: "monogram" | "garland" | "hairline" | "marquee" | "toran" | "lamps" | "fresco" | "pearls" | "tracery" | "moongate" | "lattice" | "kolam" | "pergola" | "grove" | "canopy" | "drape";
  initials: string;
  // The day that is given the dark ground, as groupByDay() keys it.
  weddingDay: string;
  // The photograph that day opens on, for a design that has one.
  scene?: { photo: string; focus: string };
};

/** The four that hang something over the way in, and are laid out alike. */
export const isBower = (suite: Suite | null) =>
  suite?.kind === "pergola" || suite?.kind === "grove" || suite?.kind === "canopy" || suite?.kind === "drape";

export function suiteFor(snapshot: SiteSnapshot): Suite | null {
  const { suite: kind, scene } = findTemplateByKey(snapshot.theme.templateKey).body;
  if (!kind) return null;
  return { kind, scene, initials: initialsOf(snapshot.site.coupleNames), weddingDay: dayKey(snapshot.site.weddingDate) };
}
