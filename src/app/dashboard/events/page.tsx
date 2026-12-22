import { replaceEventsAction, replaceScheduleItemsAction } from "@/actions/dashboard";
import { ArrayEditor } from "@/components/admin/array-editor";
import { DashboardUnavailableState } from "@/components/admin/dashboard-unavailable-state";
import { requireUser } from "@/server/auth/session";
import { getEventsEditorSiteForUser } from "@/server/repositories/wedding-site";
import { directBlobUploadsEnabled } from "@/server/storage/upload-config";
import { getAiDraftAvailability } from "@/server/services/ai/availability";
import { effectiveEventCap, getEffectivePlanForUser, getPlanLimits } from "@/server/services/plan";

function toDateTimeLocal(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

export default async function DashboardEventsPage() {
  const user = await requireUser();
  const site = await getEventsEditorSiteForUser(user.id);
  if (!site) {
    return (
      <DashboardUnavailableState
        section="Events"
        title="We couldn't load the event planner yet."
        description="Event cards and schedule details are taking longer than expected to load. Your login is still active, so you can refresh or come back after opening another section."
      />
    );
  }

  // Plan-driven event cap (null = unlimited), grandfathered to the site's
  // current event count so existing over-limit sites can still edit. Mirrors
  // the server enforcement in replaceEventsAction.
  const [planKey, ai] = await Promise.all([
    getEffectivePlanForUser(user, site.id),
    getAiDraftAvailability(user),
  ]);
  const baseEventLimit = getPlanLimits(planKey).maxEvents;
  const eventLimit = effectiveEventCap(planKey, site.events.length);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">Events</p>
        <h1 className="mt-3 font-display text-5xl text-[color:var(--text)]">Manage celebration flow</h1>
      </div>
      <ArrayEditor
        title="Event cards"
        description="Each event supports timing, audience, maps, dress code, contact details, and notes."
        items={site.events.map((event) => ({
          // Not "id": react-hook-form keeps its own row key under that name.
          eventId: event.id,
          title: event.title,
          subtitle: event.subtitle ?? "",
          description: event.description,
          startDateTime: toDateTimeLocal(event.startDateTime),
          endDateTime: toDateTimeLocal(event.endDateTime),
          dayLabel: event.dayLabel,
          locationName: event.locationName,
          fullAddress: event.fullAddress,
          googleMapsUrl: event.googleMapsUrl ?? "",
          dressCode: event.dressCode ?? "",
          notes: event.notes ?? "",
          imageUrl: event.imageUrl ?? "",
          rsvpRequired: event.rsvpRequired,
          audience: event.audience,
          contactName: event.contactName ?? "",
          contactPhone: event.contactPhone ?? "",
        }))}
        emptyItem={{
          title: "",
          subtitle: "",
          description: "",
          startDateTime: "",
          endDateTime: "",
          dayLabel: "",
          locationName: "",
          fullAddress: "",
          googleMapsUrl: "",
          dressCode: "",
          notes: "",
          imageUrl: "",
          rsvpRequired: true,
          audience: "ALL_GUESTS",
          contactName: "",
          contactPhone: "",
        }}
        fields={[
          { name: "title", label: "Title", type: "text" },
          { name: "subtitle", label: "Subtitle", type: "text" },
          {
            name: "description",
            label: "Description",
            type: "textarea",
            aiAssist: { kind: "event_description", contextFromField: "title" },
          },
          { name: "startDateTime", label: "Starts", type: "datetime-local" },
          { name: "endDateTime", label: "Ends", type: "datetime-local", minFromField: "startDateTime" },
          { name: "dayLabel", label: "Day label", type: "text" },
          { name: "locationName", label: "Location name", type: "text" },
          { name: "fullAddress", label: "Full address", type: "textarea" },
          {
            name: "googleMapsUrl",
            label: "Google Maps URL",
            type: "maps-url",
            addressFromField: "fullAddress",
          },
          { name: "dressCode", label: "Dress code", type: "text" },
          { name: "notes", label: "Notes", type: "textarea" },
          {
            name: "imageUrl",
            label: "Event image",
            type: "image-upload",
            uploadFolder: site.slug,
            useSignedUploads: directBlobUploadsEnabled,
            uploadCategory: "EVENT_BANNER",
          },
          {
            name: "audience",
            label: "Audience",
            type: "select",
            options: [
              { value: "ALL_GUESTS", label: "All guests" },
              { value: "FAMILY_ONLY", label: "Family only" },
              { value: "INVITE_ONLY", label: "Invite only" },
            ],
          },
          { name: "contactName", label: "Contact name", type: "text" },
          { name: "contactPhone", label: "Contact phone", type: "text" },
          { name: "rsvpRequired", label: "RSVP required", type: "checkbox" },
        ]}
        onSave={replaceEventsAction}
        aiEnabled={ai.enabled}
        aiRemainingToday={ai.remainingToday}
        aiRemainingLifetime={ai.remainingLifetime}
        maxItems={eventLimit ?? undefined}
        maxItemsNote={
          eventLimit
            ? baseEventLimit !== null && eventLimit > baseEventLimit
              ? `You're at your current event limit (${eventLimit}). Upgrade to Together to add more events.`
              : `Your free plan includes up to ${eventLimit} events. Upgrade to Together for unlimited events.`
            : undefined
        }
      />
      <ArrayEditor
        title="Schedule items"
        description="Curate a readable itinerary across multiple days."
        items={site.scheduleItems.map((item) => ({
          title: item.title,
          category: item.category,
          description: item.description ?? "",
          startDateTime: toDateTimeLocal(item.startDateTime),
          endDateTime: item.endDateTime ? toDateTimeLocal(item.endDateTime) : "",
          dayLabel: item.dayLabel,
          locationName: item.locationName ?? "",
        }))}
        emptyItem={{
          title: "",
          category: "",
          description: "",
          startDateTime: "",
          endDateTime: "",
          dayLabel: "",
          locationName: "",
        }}
        fields={[
          { name: "title", label: "Title", type: "text" },
          { name: "category", label: "Category", type: "text" },
          { name: "description", label: "Description", type: "textarea" },
          { name: "startDateTime", label: "Starts", type: "datetime-local" },
          { name: "endDateTime", label: "Ends", type: "datetime-local", minFromField: "startDateTime" },
          { name: "dayLabel", label: "Day label", type: "text" },
          { name: "locationName", label: "Location name", type: "text" },
        ]}
        onSave={replaceScheduleItemsAction}
      />
    </div>
  );
}
