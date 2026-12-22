import { expect, test } from "@playwright/test";

import { buildCalendar, googleCalendarUrl } from "../src/lib/calendar";
import { contrastBetween } from "../src/lib/color";
import { liveEventIds, matchEvents } from "../src/lib/event-matching";
import { templateRegistry } from "../src/lib/template-registry";
import { rsvpSchema } from "../src/lib/validations/rsvp";
import {
  countdownLine,
  daysUntil,
  directionsUrl,
  formatClockRange,
  formatFullDay,
  groupByDay,
  initialsOf,
  splitNames,
  textWidthInEms,
} from "../src/lib/wedding-format";
import { heroStyle, siteStyle } from "../src/lib/wedding-theme";
import type { SiteSnapshot } from "../src/types";

/** Pure arithmetic and wording: no page, no browser, no database. */

const site = (headline: string, coupleNames = "Kamesh & Monisha") =>
  ({ headline, coupleNames }) as SiteSnapshot["site"];

test.describe("the names on the opening screen", () => {
  test("a headline that is their two names becomes the title", () => {
    expect(splitNames(site("Kamesh weds Monisha"))).toMatchObject({ first: "Kamesh", joiner: "weds", second: "Monisha" });
  });

  test("the sentence sign-up writes for everybody is not mistaken for a name", () => {
    expect(splitNames(site("Kamesh & Monisha are getting married"))).toMatchObject({
      first: "Kamesh",
      joiner: "&",
      second: "Monisha",
      headlineUsed: true,
    });
  });

  test("a sentence of their own stays a sentence", () => {
    const names = splitNames(site("Kamesh and Monisha invite you to Dubai"));
    expect(names).toMatchObject({ first: "Kamesh", second: "Monisha", headlineUsed: false });
  });

  test("full names, and a site with a single name", () => {
    expect(splitNames(site("x", "Kamesh Murali & Monisha Ravi"))).toMatchObject({ first: "Kamesh Murali", second: "Monisha Ravi" });
    expect(splitNames(site("x", "The Murali Wedding"))).toMatchObject({ joiner: null, second: null });
  });

  test("a longer name is always measured wider", () => {
    expect(textWidthInEms("Venkatasubramanian", "roman")).toBeGreaterThan(textWidthInEms("Monisha", "roman") * 1.8);
    expect(initialsOf("Kamesh & Monisha")).toBe("K & M");
  });
});

test.describe("dates and times", () => {
  test("the clock time the couple typed is the one guests read", () => {
    expect(formatClockRange("2027-02-12T15:30:00.000Z", "2027-02-12T19:00:00.000Z")).toBe("3:30 PM to 7:00 PM");
    expect(formatFullDay("2027-02-14T23:30:00.000Z")).toBe("Sunday 14 February 2027");
    // An end before the start is a slip, not a time to print.
    expect(formatClockRange("2027-02-12T15:30:00.000Z", "2027-02-12T09:00:00.000Z")).toBe("3:30 PM");
  });

  test("days are counted by the calendar", () => {
    const wedding = "2027-02-14T09:30:00.000Z";
    expect(daysUntil(wedding, { year: 2026, month: 12, day: 22 })).toBe(54);
    expect(countdownLine(daysUntil(wedding, { year: 2027, month: 2, day: 13 }))).toBe("Tomorrow is the day");
    expect(countdownLine(daysUntil(wedding, { year: 2027, month: 2, day: 14 }))).toBe("Today is the day");
    expect(countdownLine(daysUntil(wedding, { year: 2027, month: 2, day: 15 }))).toBeNull();
  });

  test("events are grouped by day, in order", () => {
    const event = (startDateTime: string, dayLabel: string) => ({ startDateTime, dayLabel });
    const days = groupByDay([
      event("2027-02-13T17:30:00.000Z", "Saturday"),
      event("2027-02-12T15:30:00.000Z", "Day one"),
      event("2027-02-13T07:30:00.000Z", "Saturday"),
    ]);
    expect(days.map((day) => [day.weekday, day.label, day.items.length])).toEqual([
      ["Friday", "Day one", 1],
      ["Saturday", null, 2],
    ]);
  });
});

const event = {
  id: "event-mehendi",
  title: "Mehendi, evening",
  startDateTime: "2027-02-12T15:30:00.000Z",
  endDateTime: "2027-02-12T19:00:00.000Z",
  locationName: "Palm Garden Terrace",
  fullAddress: "Palm Garden Terrace, Jumeirah Beach Road, Dubai",
  dressCode: "Pastels",
  notes: null,
};

test.describe("calendar and directions", () => {
  test("a calendar entry says the clock time and no time zone", () => {
    const file = buildCalendar([event], { name: "K & M", url: "https://example.com/km", stamp: new Date(0) });
    expect(file).toContain("DTSTART:20270212T153000\r\n");
    expect(file).toContain("DTEND:20270212T190000\r\n");
    expect(file).toContain("SUMMARY:Mehendi\\, evening\\, K & M");
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
    for (const line of file.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(googleCalendarUrl(event)).toContain("dates=20270212T153000%2F20270212T190000");
  });

  test("a venue with no link of its own still has directions", () => {
    expect(directionsUrl({ ...event, googleMapsUrl: null })).toBe(
      "https://www.google.com/maps/search/?api=1&query=Palm%20Garden%20Terrace%2C%20Jumeirah%20Beach%20Road%2C%20Dubai",
    );
    expect(directionsUrl({ googleMapsUrl: "javascript:alert(1)", locationName: "Venue details coming soon", fullAddress: "" })).toBeNull();
  });
});

test.describe("saving events keeps guests' replies", () => {
  const saved = [
    { id: "a", title: "Mehendi", startDateTime: new Date("2027-02-12T15:30:00Z") },
    { id: "b", title: "Sangeet", startDateTime: new Date("2027-02-13T17:30:00Z") },
  ];
  const item = (title: string, startDateTime: string, eventId?: string) => ({ title, startDateTime, eventId });

  test("an edited event is still the same event", () => {
    expect(matchEvents(saved, [item("Henna night", "2027-02-12T16:00", "a"), item("Sangeet", "2027-02-13T17:30", "b")])).toEqual(["a", "b"]);
  });

  test("reordering, adding and removing", () => {
    expect(matchEvents(saved, [item("Sangeet", "2027-02-13T17:30", "b"), item("Haldi", "2027-02-13T07:30")])).toEqual(["b", null]);
  });

  test("an id from another wedding, or used twice, matches nothing", () => {
    expect(matchEvents(saved, [item("Party", "2027-03-01T10:00", "zzz")])).toEqual([null]);
    expect(matchEvents(saved, [item("One", "2027-02-12T15:30", "a"), item("Two", "2027-02-12T15:30", "a")])).toEqual(["a", null]);
  });

  test("an event saved twice without reloading is found by its title", () => {
    expect(matchEvents(saved, [item(" sangeet ", "2027-02-13T19:00")])).toEqual(["b"]);
  });

  test("a page published before an edit still records which celebrations a guest chose", () => {
    const published = {
      events: [
        { id: "old-1", title: "Mehendi", startDateTime: "2027-02-12T15:30:00.000Z" },
        { id: "b", title: "Sangeet night", startDateTime: "2027-02-13T17:30:00.000Z" },
        { id: "old-3", title: "Haldi", startDateTime: "2027-02-13T07:30:00.000Z" },
      ],
    };
    const ids = liveEventIds(saved, published);
    expect(ids.get("old-1")).toBe("a");
    expect(ids.get("b")).toBe("b");
    // Taken off the plan since: there is nothing to reply to.
    expect(ids.get("old-3")).toBeUndefined();
    expect(ids.get("made-up")).toBeUndefined();
    expect([...liveEventIds(saved, null).keys()]).toEqual(["a", "b"]);
  });
});

test.describe("replies", () => {
  const reply = {
    slug: "demo",
    guestName: "Asha",
    guestEmail: "asha@example.com",
    guestPhone: "+971 50 000 1111",
    status: "DECLINED",
    attendeeCount: 0,
    selectedEvents: [],
  };

  test("somebody who cannot come needs no head count and no events", () => {
    expect(rsvpSchema.safeParse(reply).success).toBe(true);
  });

  test("somebody who is coming counts at least themselves", () => {
    expect(rsvpSchema.safeParse({ ...reply, status: "ATTENDING" }).success).toBe(false);
    expect(rsvpSchema.safeParse({ ...reply, status: "ATTENDING", attendeeCount: 2 }).success).toBe(true);
  });
});

test.describe("every colour a guest reads clears its ground", () => {
  // The sixteen palettes, and two that no template would ship but a couple can
  // pick by hand.
  const palettes = [
    ...templateRegistry.map((template) => ({ name: template.key, ground: template.hero.ground, theme: template.themeDefaults })),
    ...templateRegistry.map((template) => ({
      name: `${template.key} with pale colours`,
      ground: template.hero.ground,
      theme: { ...template.themeDefaults, primaryColor: "#f3d9a4", accentColor: "#ffe9a8", mutedColor: "#c9c0b6" },
    })),
  ];

  for (const { name, ground, theme } of palettes) {
    test(name, () => {
      const page = siteStyle(theme as SiteSnapshot["theme"]) as Record<string, string>;
      const hero = heroStyle(ground, theme as SiteSnapshot["theme"]) as Record<string, string>;
      for (const ink of ["--text", "--muted", "--primary-text"]) {
        for (const paper of ["--background", "--surface", "--tint"]) {
          expect(contrastBetween(page[ink], page[paper]), `${ink} on ${paper}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrastBetween(page["--primary-ink"], page["--primary"]), "button").toBeGreaterThanOrEqual(4.5);
      for (const ink of ["--hero-ink", "--hero-soft", "--hero-link"]) {
        expect(contrastBetween(hero[ink], hero["--hero-ground"]), ink).toBeGreaterThanOrEqual(4.5);
      }
      // The cloth the grand parts of the page are cut from.
      for (const ground of ["--deep", "--deep-raised"]) {
        for (const ink of ["--deep-ink", "--deep-soft", "--deep-thread"]) {
          expect(contrastBetween(page[ink], page[ground]), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrastBetween(page["--deep-thread-ink"], page["--deep-thread"]), "button on cloth").toBeGreaterThanOrEqual(4.5);
      expect(contrastBetween(hero["--hero-joiner"], hero["--hero-ground"]), "joiner").toBeGreaterThanOrEqual(3);
      expect(contrastBetween(hero["--hero-btn-ink"], hero["--hero-btn"]), "hero button").toBeGreaterThanOrEqual(4.5);
    });
  }
});
