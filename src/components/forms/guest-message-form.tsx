"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Field, sendJson } from "@/components/forms/field";

const clientMessageSchema = z.object({
  authorName: z.string().trim().min(2, "Tell us your name.").max(100),
  message: z.string().trim().min(2, "Write a few words first.").max(500, "Please keep this under 500 characters."),
  isPrivate: z.boolean(),
});

type MessageValues = z.infer<typeof clientMessageSchema>;

export function GuestMessageForm({ slug, isOpen }: { slug: string; isOpen: boolean }) {
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState<{ isPrivate: boolean } | null>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MessageValues>({
    resolver: zodResolver(clientMessageSchema),
    defaultValues: { authorName: "", message: "", isPrivate: false },
  });

  useEffect(() => {
    if (sent) doneRef.current?.focus();
  }, [sent]);

  const onSubmit = handleSubmit(async ({ isPrivate, ...values }) => {
    setFailure(null);
    const result = await sendJson("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, ...values, visibility: isPrivate ? "PRIVATE" : "PUBLIC" }),
    });
    if (result.ok) {
      setSent({ isPrivate });
      reset();
    } else setFailure(result.message ?? "We couldn't send your message. Please try again.");
  });

  if (!isOpen) return <p className="ws-lead">New wishes are closed at the moment.</p>;

  if (sent) {
    return (
      <div className="ws-done" ref={doneRef} tabIndex={-1}>
        <h2>Thank you</h2>
        <p>
          {sent.isPrivate
            ? "Only the couple will read your message."
            : "The couple will read your message first, and then it will appear on this page."}
        </p>
        <p>
          <button type="button" className="ws-link" onClick={() => setSent(null)}>
            Write another
          </button>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="ws-form" noValidate>
      <Field id="message-name" label="Your name" error={errors.authorName?.message}>
        <input type="text" autoComplete="name" {...register("authorName")} />
      </Field>
      <Field id="message-body" label="Your message" error={errors.message?.message}>
        <textarea {...register("message")} />
      </Field>
      <label className="ws-choice">
        <input type="checkbox" {...register("isPrivate")} />
        <span>Only the couple should see this</span>
      </label>
      {failure ? (
        <p className="ws-form-status" role="alert">
          {failure}
        </p>
      ) : null}
      <div>
        <button type="submit" className="ws-btn ws-btn-solid" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send my message"}
        </button>
      </div>
    </form>
  );
}
