// Which saved event is which, when a couple saves their events.
//
// The editor saves the whole list at once. Deleting every event and writing the
// list back gave each one a new id, and guests' replies hang off that id: fixing
// a typo in a venue silently erased who was coming. So each item is matched to
// the event it already is, and only events that are really gone are removed.
type Saved = { id: string; title: string; startDateTime: Date };
type Incoming = { eventId?: string | null; title: string; startDateTime: string };

/**
 * The saved id for each incoming item, or null for a new one. An id is used at
 * most once, and only if it is one of `saved`, so a request can never reach an
 * event that belongs to another wedding.
 *
 * The title is the fallback for an event added and then saved a second time
 * without reloading: the page does not know its new id yet.
 */
export function matchEvents(saved: Saved[], incoming: Incoming[]): Array<string | null> {
  const free = new Map(saved.map((event) => [event.id, event]));
  const result: Array<string | null> = incoming.map((item) => {
    if (!item.eventId || !free.has(item.eventId)) return null;
    free.delete(item.eventId);
    return item.eventId;
  });
  const claim = (index: number, matches: (event: Saved) => boolean) => {
    if (result[index]) return;
    const found = [...free.values()].find(matches);
    if (!found) return;
    free.delete(found.id);
    result[index] = found.id;
  };
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  incoming.forEach((item, index) =>
    claim(
      index,
      (event) => same(event.title, item.title) && event.startDateTime.getTime() === new Date(item.startDateTime).getTime(),
    ),
  );
  incoming.forEach((item, index) => claim(index, (event) => same(event.title, item.title)));
  return result;
}

/**
 * For an id a guest's page was published with, the event it is today.
 *
 * Guests see the copy of the events frozen when the couple last published.
 * Before events kept their ids, saving the list gave every one a new id, so a
 * page published earlier still sends ids that no longer exist, and the guest's
 * choice of celebrations was dropped without a word. An event that really is
 * gone maps to nothing.
 */
export function liveEventIds(live: Saved[], published: unknown): Map<string, string> {
  const ids = new Map(live.map((event) => [event.id, event.id]));
  const events = (published as { events?: unknown } | null | undefined)?.events;
  if (!Array.isArray(events)) return ids;
  const known = events.filter(
    (event): event is { id: string; title: string; startDateTime: string } =>
      typeof event?.id === "string" && typeof event?.title === "string" && typeof event?.startDateTime === "string",
  );
  const matched = matchEvents(
    live,
    known.map((event) => ({ eventId: event.id, title: event.title, startDateTime: event.startDateTime })),
  );
  known.forEach((event, index) => {
    const id = matched[index];
    if (id && !ids.has(event.id)) ids.set(event.id, id);
  });
  return ids;
}
