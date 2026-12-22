"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Field, sendJson } from "@/components/forms/field";
import { uploadFileWithSignedUrl } from "@/lib/uploads/client";

const clientUploadSchema = z.object({
  submitterName: z.string().trim().min(2, "Tell us your name.").max(100),
  eventId: z.string(),
  message: z.string().max(280, "Please keep this under 280 characters."),
  externalUrl: z.string().trim().url("Paste the whole link, starting with https://").or(z.literal("")),
});

type UploadValues = z.infer<typeof clientUploadSchema>;

export function GuestUploadForm({
  slug,
  events,
  isOpen,
  useSignedUploads,
}: {
  slug: string;
  events: Array<{ id: string; title: string }>;
  isOpen: boolean;
  useSignedUploads: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const doneRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UploadValues>({
    resolver: zodResolver(clientUploadSchema),
    defaultValues: { submitterName: "", eventId: "", message: "", externalUrl: "" },
  });

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    if (sent) doneRef.current?.focus();
  }, [sent]);

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    if (!file && !values.externalUrl) {
      setFailure("Choose a photo or video, or paste a link to one.");
      return;
    }
    if (file && values.externalUrl) {
      setFailure("Send either a file or a link, one at a time.");
      return;
    }

    const formData = new FormData();
    formData.append("slug", slug);
    formData.append("submitterName", values.submitterName);
    formData.append("eventId", values.eventId);
    formData.append("caption", "");
    formData.append("message", values.message);
    formData.append("externalUrl", values.externalUrl);

    if (file && useSignedUploads) {
      try {
        const uploaded = await uploadFileWithSignedUrl({
          folder: slug,
          file,
          payload: { scope: "guest", slug },
          onProgress: (event) => setProgress(Math.round(event.percentage)),
        });
        formData.append("uploadedUrl", uploaded.uploadedUrl);
        formData.append("storageKey", uploaded.storageKey);
        formData.append("mimeType", uploaded.mimeType);
        formData.append("sizeBytes", String(uploaded.sizeBytes));
      } catch (error) {
        setProgress(0);
        setFailure(error instanceof Error ? error.message : "The upload stopped. Please try again.");
        return;
      }
    } else if (file) {
      formData.append("file", file);
    }

    const result = await sendJson("/api/uploads/guest", { method: "POST", body: formData });
    setProgress(0);
    if (!result.ok) {
      setFailure(result.message ?? "The upload didn't go through. Please try again.");
      return;
    }
    setFile(null);
    reset({ ...values, message: "", externalUrl: "" });
    setSent(true);
  });

  if (!isOpen) return <p className="ws-lead">Sharing is closed at the moment.</p>;

  if (sent) {
    return (
      <div className="ws-done" ref={doneRef} tabIndex={-1}>
        <h2>Thank you</h2>
        <p>The couple will see it first, and then it will appear on this page.</p>
        <p>
          <button type="button" className="ws-link" onClick={() => setSent(false)}>
            Share another
          </button>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="ws-form" noValidate>
      <Field id="upload-file" label="Your photo or video" hint="JPG, PNG, WebP, MP4 or MOV.">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </Field>
      {preview ? (
        <div className="ws-memories-media">
          {file?.type.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="The photo you chose" className="ws-cover-fit" />
          ) : (
            <video src={preview} controls playsInline />
          )}
        </div>
      ) : null}
      <Field id="upload-name" label="Your name" error={errors.submitterName?.message}>
        <input type="text" autoComplete="name" {...register("submitterName")} />
      </Field>
      {events.length ? (
        <Field id="upload-event" label="Which celebration?" optional>
          <select {...register("eventId")}>
            <option value="">Not sure</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field id="upload-message" label="A few words with it" optional error={errors.message?.message}>
        <textarea {...register("message")} />
      </Field>
      <details className="ws-more-fields">
        <summary>Share a link instead of a file</summary>
        <div>
          <Field id="upload-url" label="Link to a video" optional error={errors.externalUrl?.message}>
            <input type="url" inputMode="url" placeholder="https://" {...register("externalUrl")} />
          </Field>
        </div>
      </details>
      {progress > 0 ? (
        <p role="status" className="ws-hint">
          Sending: {progress}%
        </p>
      ) : null}
      {failure ? (
        <p className="ws-form-status" role="alert">
          {failure}
        </p>
      ) : null}
      <div>
        <button type="submit" className="ws-btn ws-btn-solid" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Share it"}
        </button>
      </div>
    </form>
  );
}
