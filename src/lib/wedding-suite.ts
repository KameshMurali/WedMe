import { findTemplateByKey } from "@/lib/template-registry";
import { dayKey, initialsOf } from "@/lib/wedding-format";
import type { SiteSnapshot } from "@/types";

/** What a design with its own set of stationery needs on each piece of it. */
export type Suite = {
  initials: string;
  // The day that is given the dark ground, as groupByDay() keys it.
  weddingDay: string;
};

export function suiteFor(snapshot: SiteSnapshot): Suite | null {
  if (!findTemplateByKey(snapshot.theme.templateKey).body.suite) return null;
  return { initials: initialsOf(snapshot.site.coupleNames), weddingDay: dayKey(snapshot.site.weddingDate) };
}
