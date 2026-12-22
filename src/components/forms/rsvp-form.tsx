"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Field, sendJson } from "@/components/forms/field";
import { firstNameOf } from "@/lib/wedding-format";

export type RsvpEvent = {
  id: string;
  title: string;
  // "Friday 12 February, 3:30 PM"
  when: string;
  // Set when the event is not for everybody.
  note: string | null;
};

const MAX_GUESTS = 10;

// What is asked depends on the answer to the first question. Somebody who cannot
// come is not asked to pick celebrations or a head count: they say no, say who
// they are, and can leave a note.
function buildSchema(hasEvents: boolean) {
  return z
    .object({
      status: z.enum(["ATTENDING", "MAYBE", "DECLINED"], { error: "Choose one to begin." }),
      guestName: z.string().trim().min(2, "Tell us your name."),
      guestEmail: z.string().trim().min(1, "Add an email address.").email("That email address doesn't look right."),
      guestPhone: z
        .string()
        .max(30, "That number is too long.")
        .refine((value) => value.replace(/\D/g, "").length >= 7, "Add a phone number we can reach you on."),
      attendeeCount: z.number(),
      selectedEventIds: z.array(z.string()),
      noteToCouple: z.string().max(500, "Please keep this under 500 characters."),
      mealPreference: z.string().max(120, "Please keep this under 120 characters."),
      accessibilityNeeds: z.string().max(300, "Please keep this under 300 characters."),
      accommodationNeeds: z.string().max(200, "Please keep this under 200 characters."),
      travelNotes: z.string().max(300, "Please keep this under 300 characters."),
      guestSide: z.enum(["", "PARTNER_ONE", "PARTNER_TWO", "BOTH"]),
      inviteCode: z.string().max(40, "That code is too long."),
    })
    .refine((value) => value.status === "DECLINED" || !hasEvents || value.selectedEventIds.length > 0, {
      message: "Tick at least one celebration.",
      path: ["selectedEventIds"],
    });
}

type Values = z.infer<ReturnType<typeof buildSchema>>;

export function RsvpForm({
  slug,
  events,
  isOpen,
  partnerOneName,
  partnerTwoName,
}: {
  slug: string;
  events: RsvpEvent[];
  isOpen: boolean;
  // The couple's own names, for the "whose side" question and the thank you.
  partnerOneName: string;
  partnerTwoName: string;
}) {
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState<Values | null>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const failureRef = useRef<HTMLParagraphElement>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(buildSchema(events.length > 0)),
    defaultValues: {
      guestName: "",
      guestEmail: "",
      guestPhone: "",
      attendeeCount: 1,
      // One celebration open to everybody needs no choosing. With several, nothing is ticked for
      // the guest: a head count the caterer is paid by should be what people
      // said, not what they failed to untick.
      selectedEventIds: events.length === 1 && !events[0].note ? [events[0].id] : [],
      noteToCouple: "",
      mealPreference: "",
      accessibilityNeeds: "",
      accommodationNeeds: "",
      travelNotes: "",
      guestSide: "",
      inviteCode: "",
    },
  });

  const status = watch("status");
  const count = watch("attendeeCount");
  const chosen = watch("selectedEventIds") ?? [];
  const coming = status === "ATTENDING" || status === "MAYBE";
  const open = events.filter((event) => !event.note);

  useEffect(() => {
    if (sent) doneRef.current?.focus();
  }, [sent]);

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    const declined = values.status === "DECLINED";
    const answered = declined ? open.map((event) => event.id) : values.selectedEventIds;
    const result = await sendJson("/api/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        // Typed before they changed their answer, and no longer on the form.
        ...(declined ? { mealPreference: "", accessibilityNeeds: "", accommodationNeeds: "", travelNotes: "", guestSide: "", inviteCode: "" } : null),
        slug,
        attendeeCount: declined ? 0 : values.attendeeCount,
        selectedEvents: answered.map((eventId) => ({ eventId, status: values.status })),
      }),
    });
    if (result.ok) {
      setSent(values);
      return;
    }
    setFailure(result.message ?? "We couldn't save your reply. Please try again.");
    requestAnimationFrame(() => failureRef.current?.focus());
  });

  const couple = [partnerOneName, partnerTwoName].filter(Boolean).map(firstNameOf).join(" and ");

  if (!isOpen) {
    return <p className="ws-lead">Replies are closed at the moment. Please get in touch with {couple} directly.</p>;
  }

  if (sent) {
    const picked = events.filter((event) => sent.selectedEventIds.includes(event.id));
    return (
      <div className="ws-done" ref={doneRef} tabIndex={-1}>
        <h2>
          {sent.status === "DECLINED"
            ? "Thank you for telling us"
            : sent.status === "MAYBE"
              ? "Thank you, we hope you can make it"
              : `See you there, ${firstNameOf(sent.guestName)}`}
        </h2>
        <p>
          {sent.status === "DECLINED"
            ? `${couple} will miss you.`
            : `${couple} have your reply for ${sent.attendeeCount === 1 ? "one person" : `${sent.attendeeCount} people`}.`}
        </p>
        {sent.status !== "DECLINED" && picked.length ? (
          <ul>
            {picked.map((event) => (
              <li key={event.id}>
                <strong>{event.title}</strong>
                <small>{event.when}</small>
              </li>
            ))}
          </ul>
        ) : null}
        <p>
          <button
            type="button"
            className="ws-link"
            onClick={() => {
              reset();
              setSent(null);
            }}
          >
            Reply for someone else
          </button>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="ws-form" noValidate>
      <fieldset aria-describedby={errors.status ? "rsvp-status-error" : undefined}>
        <legend>Can you come?</legend>
        <div className="ws-answers">
          {(
            [
              ["ATTENDING", "Yes, I'll be there"],
              ["MAYBE", "Not sure yet"],
              ["DECLINED", "Sorry, I can't"],
            ] as const
          ).map(([value, label]) => (
            <label key={value}>
              <input type="radio" value={value} {...register("status")} />
              {label}
            </label>
          ))}
        </div>
        {errors.status ? (
          <p id="rsvp-status-error" className="ws-error">
            {errors.status.message}
          </p>
        ) : null}
      </fieldset>

      <Field id="rsvp-name" label="Your name" error={errors.guestName?.message}>
        <input type="text" autoComplete="name" {...register("guestName")} />
      </Field>

      {coming ? (
        <>
          {events.length > 1 || events[0]?.note ? (
            <fieldset aria-describedby={errors.selectedEventIds ? "rsvp-events-error" : undefined}>
              <legend>{events.length > 1 ? "Which celebrations?" : "Which celebration?"}</legend>
              <div className="ws-choices">
                {events.map((event) => (
                  <label key={event.id} className="ws-choice">
                    <input type="checkbox" value={event.id} {...register("selectedEventIds")} />
                    <span>
                      <strong>{event.title}</strong>
                      <small>{[event.when, event.note].filter(Boolean).join(" · ")}</small>
                    </span>
                  </label>
                ))}
              </div>
              {open.length > 1 && open.some((event) => !chosen.includes(event.id)) ? (
                <button
                  type="button"
                  className="ws-link"
                  onClick={() =>
                    setValue("selectedEventIds", [...new Set([...chosen, ...open.map((event) => event.id)])], {
                      shouldValidate: Boolean(errors.selectedEventIds),
                    })
                  }
                >
                  {open.length === events.length ? "I'm coming to all of them" : "I'm coming to everything open to all"}
                </button>
              ) : null}
              {errors.selectedEventIds ? (
                <p id="rsvp-events-error" className="ws-error">
                  {errors.selectedEventIds.message}
                </p>
              ) : null}
            </fieldset>
          ) : null}

          <div role="group" aria-labelledby="rsvp-count-label">
            <p id="rsvp-count-label" className="ws-label">
              How many of you? <small>Count yourself and any children.</small>
            </p>
            <div className="ws-stepper">
              <button
                type="button"
                aria-label="One fewer"
                disabled={count <= 1}
                onClick={() => setValue("attendeeCount", Math.max(1, count - 1))}
              >
                &minus;
              </button>
              <output aria-live="polite">{count}</output>
              <button
                type="button"
                aria-label="One more"
                disabled={count >= MAX_GUESTS}
                onClick={() => setValue("attendeeCount", Math.min(MAX_GUESTS, count + 1))}
              >
                +
              </button>
            </div>
            {count >= MAX_GUESTS ? <p className="ws-hint">More than ten of you? Tell {couple} the full number in your note.</p> : null}
          </div>
        </>
      ) : null}

      <div className="ws-pair">
        <Field id="rsvp-email" label="Email" error={errors.guestEmail?.message}>
          <input type="email" autoComplete="email" inputMode="email" {...register("guestEmail")} />
        </Field>
        <Field id="rsvp-phone" label="Phone" error={errors.guestPhone?.message}>
          <input type="tel" autoComplete="tel" {...register("guestPhone")} />
        </Field>
      </div>

      {coming ? (
        <Field id="rsvp-meal" label="Food needs or allergies" optional error={errors.mealPreference?.message}>
          <input type="text" placeholder="Vegetarian, no nuts" maxLength={120} {...register("mealPreference")} />
        </Field>
      ) : null}

      <Field id="rsvp-note" label={`A note to ${couple}`} optional error={errors.noteToCouple?.message}>
        <textarea {...register("noteToCouple")} />
      </Field>

      {coming ? (
        <details className="ws-more-fields">
          <summary>Travel, access or an invite code</summary>
          <div>
            <Field id="rsvp-access" label="Anything that would make it easier to join us" optional error={errors.accessibilityNeeds?.message}>
              <input type="text" placeholder="Step-free access, a seat near the front" maxLength={300} {...register("accessibilityNeeds")} />
            </Field>
            <div className="ws-pair">
              <Field id="rsvp-travel" label="Travel plans" optional error={errors.travelNotes?.message}>
                <input type="text" placeholder="Landing on Thursday evening" maxLength={300} {...register("travelNotes")} />
              </Field>
              <Field id="rsvp-stay" label="Help with a place to stay" optional error={errors.accommodationNeeds?.message}>
                <input type="text" placeholder="Two rooms, three nights" maxLength={200} {...register("accommodationNeeds")} />
              </Field>
              {partnerTwoName ? (
                <Field id="rsvp-side" label="Whose guest are you?" optional>
                  <select {...register("guestSide")}>
                    <option value="">Rather not say</option>
                    <option value="PARTNER_ONE">{firstNameOf(partnerOneName)}&apos;s</option>
                    <option value="PARTNER_TWO">{firstNameOf(partnerTwoName)}&apos;s</option>
                    <option value="BOTH">Both</option>
                  </select>
                </Field>
              ) : null}
              <Field id="rsvp-code" label="Invite code" optional error={errors.inviteCode?.message}>
                <input type="text" autoComplete="off" autoCapitalize="characters" maxLength={40} {...register("inviteCode")} />
              </Field>
            </div>
          </div>
        </details>
      ) : null}

      {failure ? (
        <p className="ws-form-status" role="alert" tabIndex={-1} ref={failureRef}>
          {failure}
        </p>
      ) : null}

      <div>
        <button type="submit" className="ws-btn ws-btn-solid" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send my reply"}
        </button>
        {Object.keys(errors).length ? (
          <p className="ws-error" role="status">
            Something above still needs filling in.
          </p>
        ) : null}
      </div>
    </form>
  );
}
