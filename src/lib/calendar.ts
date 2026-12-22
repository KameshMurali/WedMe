import type { SiteSnapshot } from "@/types";

type CalendarEvent = Pick<
  SiteSnapshot["events"][number],
  "id" | "title" | "startDateTime" | "endDateTime" | "locationName" | "fullAddress" | "dressCode" | "notes"
>;

// "20270212T153000", with no zone and no trailing Z. The couple typed a
// wall-clock time and never said which zone it is in, so the calendar entry says
// the same clock time and nothing it does not know (a "floating" time). A Z here
// would move the ceremony by the guest's distance from Greenwich.
function floating(value: string, plusHours = 0) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCHours(date.getUTCHours() + plusHours);
  return date.toISOString().replace(/[-:]/g, "").slice(0, 15);
}

function span(event: CalendarEvent) {
  const start = floating(event.startDateTime);
  const real = new Date(event.endDateTime) > new Date(event.startDateTime);
  const end = real ? floating(event.endDateTime) : floating(event.startDateTime, 2);
  return start && end ? { start, end } : null;
}

function place(event: CalendarEvent) {
  return event.fullAddress?.includes(event.locationName)
    ? event.fullAddress
    : [event.locationName, event.fullAddress].filter(Boolean).join(", ");
}

function details(event: CalendarEvent) {
  return [event.dressCode ? `Wear: ${event.dressCode}` : null, event.notes].filter(Boolean).join("\n");
}

export function googleCalendarUrl(event: CalendarEvent) {
  const when = span(event);
  const params = new URLSearchParams({ action: "TEMPLATE", text: event.title, location: place(event) });
  if (when) params.set("dates", `${when.start}/${when.end}`);
  if (details(event)) params.set("details", details(event));
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// RFC 5545 caps a line at 75 octets, continued with a leading space.
function fold(line: string) {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = "";
  for (const character of line) {
    if (encoder.encode(current + character).length > 73) {
      lines.push(current);
      current = " ";
    }
    current += character;
  }
  lines.push(current);
  return lines.join("\r\n");
}

export function buildCalendar(events: CalendarEvent[], { name, url, stamp }: { name: string; url: string; stamp: Date }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ToNewBeginning//Wedding//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
  ];
  for (const event of events) {
    const when = span(event);
    if (!when) continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id.replace(/[^\w-]/g, "")}@tonewbeginning.com`,
      `DTSTAMP:${stamp.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART:${when.start}`,
      `DTEND:${when.end}`,
      `SUMMARY:${escapeText(`${event.title}, ${name}`)}`,
      `LOCATION:${escapeText(place(event))}`,
      `DESCRIPTION:${escapeText([details(event), url].filter(Boolean).join("\n"))}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
