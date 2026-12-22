import type { SiteSnapshot } from "@/types";

// Words, dates and names for the guest-facing pages.
//
// ALL TIMES HERE ARE READ IN UTC, ON PURPOSE. The dashboard's date fields have
// no time zone: a couple types "5:30 PM" and that wall-clock time is stored as
// if it were UTC. Reading it back in UTC is what returns the 5:30 PM they
// typed. Formatting in the server's or the guest's own zone would quietly move
// a ceremony by several hours for anyone reading from another country.
const LOCALE = "en-GB";

function valid(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function format(value: string | Date | null | undefined, options: Intl.DateTimeFormatOptions) {
  const date = valid(value);
  return date ? new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", ...options }).format(date) : null;
}

/** "Sunday 14 February 2027" */
export function formatFullDay(value: string | Date | null | undefined) {
  return format(value, { weekday: "long", day: "numeric", month: "long", year: "numeric" })?.replace(",", "") ?? null;
}

/** "14 February" */
export function formatDayMonth(value: string | Date | null | undefined) {
  return format(value, { day: "numeric", month: "long" });
}

/** "Sun 14 Feb" */
export function formatShortDay(value: string | Date | null | undefined) {
  return format(value, { weekday: "short", day: "numeric", month: "short" })?.replace(",", "") ?? null;
}

export function formatWeekday(value: string | Date | null | undefined) {
  return format(value, { weekday: "long" });
}

/** "5:30 PM" */
export function formatClock(value: string | Date | null | undefined) {
  return format(value, { hour: "numeric", minute: "2-digit", hour12: true })?.replace(/\s?([ap])m$/i, (_, half: string) => ` ${half.toUpperCase()}M`) ?? null;
}

/** "3:30 PM to 7:00 PM", or just the start when there is no real end. */
export function formatClockRange(start: string, end?: string | null) {
  const from = formatClock(start);
  if (!from) return null;
  const startDate = valid(start);
  const endDate = valid(end);
  if (!startDate || !endDate || endDate <= startDate) return from;
  return `${from} to ${formatClock(endDate)}`;
}

/** The calendar day a stored wall-clock time falls on. */
export function dayKey(value: string | Date | null | undefined) {
  return valid(value)?.toISOString().slice(0, 10) ?? "";
}

/**
 * Whole calendar days from `today` to the wedding: 0 on the day itself, negative
 * after it. Counted day to day rather than in 24-hour blocks, so "1 day to go"
 * is true all through the day before, whatever time the ceremony starts.
 */
export function daysUntil(weddingDate: string | Date, today: { year: number; month: number; day: number }) {
  const key = dayKey(weddingDate);
  if (!key) return null;
  const [year, month, day] = key.split("-").map(Number);
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(today.year, today.month - 1, today.day)) / 86_400_000);
}

export function countdownLine(days: number | null) {
  if (days === null || days < 0) return null;
  if (days === 0) return "Today is the day";
  if (days === 1) return "Tomorrow is the day";
  return `${days.toLocaleString("en-GB")} days to go`;
}

export type DayGroup<T> = { key: string; weekday: string; date: string; label: string | null; items: T[] };

/** Groups anything with a start time into days, in the order they happen. */
export function groupByDay<T extends { startDateTime: string; dayLabel: string }>(items: T[]): DayGroup<T>[] {
  const sorted = [...items].sort((a, b) => a.startDateTime.localeCompare(b.startDateTime));
  const days = new Map<string, DayGroup<T>>();
  for (const item of sorted) {
    const key = dayKey(item.startDateTime) || item.dayLabel;
    let group = days.get(key);
    if (!group) {
      const weekday = formatWeekday(item.startDateTime) ?? item.dayLabel;
      group = {
        key,
        weekday,
        date: formatDayMonth(item.startDateTime) ?? "",
        // The couple's own name for the day ("Day one"), unless it only
        // repeats the weekday printed right above it.
        label: item.dayLabel && !item.dayLabel.toLowerCase().includes(weekday.toLowerCase()) ? item.dayLabel : null,
        items: [],
      };
      days.set(key, group);
    }
    group.items.push(item);
  }
  return [...days.values()];
}

/** Their own map link, or a search for the venue they typed. */
export function directionsUrl(event: { googleMapsUrl: string | null; locationName: string; fullAddress: string }) {
  if (event.googleMapsUrl && /^https?:\/\//i.test(event.googleMapsUrl)) return event.googleMapsUrl;
  const parts = [event.locationName, event.fullAddress].filter(
    (part) => part && !/coming soon|to be (announced|confirmed)|^tb[ac]$/i.test(part),
  );
  if (!parts.length) return null;
  // Addresses often repeat the venue's name; searching it twice finds less.
  const query = parts[1]?.includes(parts[0]) ? parts[1] : parts.join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export type CoupleNames = { first: string; joiner: string | null; second: string | null; headlineUsed: boolean };

/**
 * The names as the opening screen sets them.
 *
 * Couples write a headline ("Kamesh weds Monisha") and the product prefills one
 * for them. When it is simply their two names it IS the title, and the word
 * between them becomes the small word between two big ones. Anything longer is a
 * sentence rather than a title, so the names stand alone and the sentence is
 * printed underneath the opening screen instead.
 */
export function splitNames(site: SiteSnapshot["site"]): CoupleNames {
  // Sign-up writes "A & B are getting married" for everybody. Under two names,
  // a date and an RSVP button, the last three words say nothing new.
  const headline = (site.headline?.trim() ?? "").replace(/\s+are getting married[.!]?$/i, "");
  const match = headline.match(/^(.+?)\s+(weds|&|and|\+)\s+(.+?)[.!]?$/i);
  // Only their names count as names: "Asha and Dev invite you" is a sentence.
  const known = new Set(site.coupleNames.toLowerCase().split(/[\s&]+/));
  const isName = (value: string) => value.toLowerCase().split(/\s+/).every((word) => known.has(word));
  if (match && isName(match[1]) && isName(match[3])) {
    const joiner = match[2].toLowerCase();
    return { first: match[1], joiner: joiner === "weds" ? "weds" : "&", second: match[3], headlineUsed: true };
  }
  const [first, ...rest] = site.coupleNames.split(" & ");
  const second = rest.join(" & ").trim();
  return { first: first.trim(), joiner: second ? "&" : null, second: second || null, headlineUsed: false };
}

export function firstNameOf(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** "K & M", for the smallest places a name has to fit. */
export function initialsOf(coupleNames: string) {
  const letters = coupleNames
    .split(" & ")
    .map((name) => Array.from(name.trim())[0]?.toUpperCase())
    .filter(Boolean);
  return letters.slice(0, 2).join(" & ");
}

// How wide each heading face sets, against Cormorant.
const FACE_WIDTH: Record<string, number> = { luxe: 1.62, roman: 1.2, royal: 1.24, tamil: 1.2, arabic: 1.2, sc: 1, display: 1 };

/**
 * Roughly how many ems wide a line sets. It drives the size of the names, so
 * that the longest one always fits its column instead of being cut or broken in
 * half. Rounded up on purpose: a name set slightly small is invisible, a name
 * that runs off a phone is not.
 */
export function textWidthInEms(text: string, headingFontKey: string) {
  let units = 0;
  for (const character of text) {
    if (/[mwMW@]/.test(character)) units += 0.82;
    else if (/[iljtfrI.,'’| -]/.test(character)) units += 0.3;
    else if (/[A-Z&]/.test(character)) units += 0.68;
    else if (/[\u0B80-\u0BFF\u3400-\u9FFF\u0900-\u097F]/.test(character)) units += 1;
    else units += 0.47;
  }
  return Math.max(units * (FACE_WIDTH[headingFontKey] ?? 1.2) * 1.04, 2);
}
