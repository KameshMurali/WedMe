import { siteUrl } from "@/lib/constants";
import { buildCalendar } from "@/lib/calendar";
import { sectionEnabled } from "@/lib/wedding-sections";
import { getSiteAccess } from "@/server/services/site-access";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

// A wedding's events as a calendar file: one with ?event=<id>, otherwise all of
// them.
//
// A route handler is NOT wrapped by [slug]/layout.tsx, so the password gate that
// protects the pages does not protect this. It has to ask for itself, first.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await getSiteAccess(slug);
  if (!access?.ok) return new Response("Not found", { status: 404 });

  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot || !sectionEnabled(snapshot, "EVENTS")) return new Response("Not found", { status: 404 });

  const id = new URL(request.url).searchParams.get("event");
  const events = id
    ? snapshot.events.filter((event) => event.id === id)
    : // "Every celebration" means the ones everybody is invited to. A guest who
      // was asked to a family event adds that one by itself.
      snapshot.events.filter((event) => event.audience === "ALL_GUESTS");
  if (!events.length) return new Response("Not found", { status: 404 });

  const body = buildCalendar(events, {
    name: `${snapshot.site.coupleNames}'s wedding`,
    url: `${siteUrl}/${snapshot.site.slug}`,
    stamp: new Date(),
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${snapshot.site.slug}.ics"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
