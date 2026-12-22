import { cloneElement, isValidElement } from "react";

// A labelled field on a guest form. The hint and the error are tied to the
// input, so a screen reader reads out what is wrong and not only that
// something is.
export function Field({
  id,
  label,
  optional = false,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactElement<Record<string, unknown>>;
}) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={id} className="ws-label">
        {label} {optional ? <small>(optional)</small> : null}
      </label>
      {isValidElement(children)
        ? cloneElement(children, {
            id,
            "aria-invalid": error ? true : undefined,
            "aria-describedby": describedBy || undefined,
          })
        : children}
      {hint ? (
        <p id={`${id}-hint`} className="ws-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="ws-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Reads a JSON reply without trusting that there is one. */
export async function sendJson(url: string, init: RequestInit): Promise<{ ok: boolean; message: string | null }> {
  try {
    const response = await fetch(url, init);
    const body = (await response.json().catch(() => ({}))) as { error?: string; success?: string };
    return { ok: response.ok, message: (response.ok ? body.success : body.error) ?? null };
  } catch {
    return { ok: false, message: "We couldn't reach the site. Check your connection and try again." };
  }
}
