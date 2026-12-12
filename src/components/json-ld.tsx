import { serializeJsonLd } from "@/lib/json-ld";

/**
 * The ONLY sanctioned way to emit a JSON-LD block in this app.
 *
 * Use this instead of writing
 *   <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(x) }} />
 * which is a stored-XSS vector wherever `x` carries couple- or guest-controlled
 * strings. See src/lib/json-ld.ts for why, and tests/json-ld.spec.ts for the
 * guard that fails if the raw pattern comes back.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
