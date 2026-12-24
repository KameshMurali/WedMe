import { findTemplateByKey } from "@/lib/template-registry";
import { dayKey, initialsOf } from "@/lib/wedding-format";
import type { SiteSnapshot } from "@/types";

/** What a design with its own set of stationery needs on each piece of it. */
export type Suite = {
  // Which set it is. The markup is shared; each is drawn in wedding-suite.css.
  kind: "monogram" | "garland" | "hairline";
  initials: string;
  // The day that is given the dark ground, as groupByDay() keys it.
  weddingDay: string;
};

export function suiteFor(snapshot: SiteSnapshot): Suite | null {
  const kind = findTemplateByKey(snapshot.theme.templateKey).body.suite;
  if (!kind) return null;
  return { kind, initials: initialsOf(snapshot.site.coupleNames), weddingDay: dayKey(snapshot.site.weddingDate) };
}
