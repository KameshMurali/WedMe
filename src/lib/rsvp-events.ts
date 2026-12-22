import type { RsvpEvent } from "@/components/forms/rsvp-form";
import { formatClock, formatFullDay } from "@/lib/wedding-format";
import type { SiteSnapshot } from "@/types";

// Only worth saying when it is not everybody.
export const audienceLabels: Record<string, string | undefined> = {
  FAMILY_ONLY: "Family only",
  INVITE_ONLY: "By invitation",
};

/** The celebrations a guest can reply to, in the order they happen. */
export function rsvpEvents(events: SiteSnapshot["events"]): RsvpEvent[] {
  return events
    // The couple can mark one as not needing a reply.
    .filter((event) => event.rsvpRequired)
    .sort((a, b) => a.startDateTime.localeCompare(b.startDateTime))
    .map((event) => ({
      id: event.id,
      title: event.title,
      when: [formatFullDay(event.startDateTime)?.replace(/ \d{4}$/, ""), formatClock(event.startDateTime)]
        .filter(Boolean)
        .join(", "),
      note: audienceLabels[event.audience] ?? null,
    }));
}
