import type { SiteSnapshot } from "@/types";

// Which parts of a wedding site exist for a guest.
//
// Two rules. A section the couple switched off is off everywhere: the home
// page, the menu and the footer. And a section with nothing in it is not
// announced: a guest should never be shown a heading, a menu item or a page that
// says "coming soon" for something the couple may never add.
export type GuestPage = { href: string; label: string };

export function sectionEnabled(snapshot: SiteSnapshot, type: string) {
  const config = snapshot.sections.find((section) => section.type === type);
  return config ? config.enabled : true;
}

export function visibleSections(snapshot: SiteSnapshot) {
  const on = (type: string, hasContent: boolean) => hasContent && sectionEnabled(snapshot, type);
  const photos = snapshot.mediaAssets.filter((asset) => asset.category === "GALLERY");
  return {
    story: on("STORY", snapshot.storyMilestones.length > 0),
    events: on("EVENTS", snapshot.events.length > 0),
    schedule: on("SCHEDULE", snapshot.scheduleItems.length > 0),
    dress: on("DRESS_CODE", snapshot.dressCodeGuides.length > 0),
    travel: on("EXPERIENCE", snapshot.travelGuideItems.length > 0),
    questions: on("EXPERIENCE", snapshot.faqItems.length > 0),
    tidbits: on("TIDBITS", snapshot.tidbits.length > 0),
    photos: on("GALLERY", photos.length > 0),
    films: on("VIDEOS", snapshot.embeddedVideos.length > 0),
    gifts: on("REGISTRY", snapshot.registryLinks.length > 0),
    rsvp: sectionEnabled(snapshot, "RSVP") && snapshot.publish.isRsvpOpen,
    // These two stay in the menu when they are closed to new entries, because
    // what guests already left is still worth reading.
    memories: sectionEnabled(snapshot, "MEMORIES"),
    wishes: sectionEnabled(snapshot, "MESSAGES"),
  };
}

/** The menu, in the order a guest needs it. RSVP has its own button. */
export function guestPages(snapshot: SiteSnapshot): GuestPage[] {
  const show = visibleSections(snapshot);
  const pages: Array<GuestPage & { when: boolean }> = [
    { href: "/events", label: "Celebrations", when: show.events },
    { href: "/schedule", label: "Schedule", when: show.schedule },
    { href: "/story", label: "Our story", when: show.story },
    { href: "/experience", label: "Travel", when: show.travel || show.questions || show.dress || show.tidbits },
    { href: "/gallery", label: "Photographs", when: show.photos || show.films },
    { href: "/registry", label: "Gifts", when: show.gifts },
    { href: "/wishes", label: "Wishes", when: show.wishes },
    { href: "/memories", label: "Share photos", when: show.memories },
  ];
  return pages.filter((page) => page.when).map(({ href, label }) => ({ href, label }));
}
