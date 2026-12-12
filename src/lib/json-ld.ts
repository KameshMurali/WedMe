/**
 * Safe serialization for JSON-LD injected with dangerouslySetInnerHTML.
 *
 * `JSON.stringify` escapes `"` and `\` and control characters. It does NOT
 * escape `<`, `>` or `&`, and the HTML tokenizer does not care that a `</script>`
 * sits inside a JSON string literal — it ends the element there. So a value
 * containing
 *
 *   </script><script>alert(document.domain)</script>
 *
 * closes the `application/ld+json` block and opens a fresh, type-less,
 * EXECUTING one. That is 48 characters, and the couple-controlled fields that
 * reach these blocks (partnerOneName, partnerTwoName, event titles, venue
 * names) are bounded by length only — `z.string().min(2).max(80)` — with no
 * charset restriction. Verified against this project's own react-dom 19.2.5:
 * `renderToStaticMarkup` emits the payload byte-for-byte.
 *
 * The app's CSP (next.config.ts) ships `script-src 'self' 'unsafe-inline'`, so
 * the injected script is permitted rather than blocked, and
 * `img-src 'self' data: blob: https:` leaves exfiltration open. A CSP is NOT
 * the control here.
 *
 * `<`, `>` and `&` can only ever appear INSIDE string values in the output of
 * JSON.stringify — JSON's structural characters are `{}[]:,"` and whitespace —
 * so escaping them globally cannot corrupt the document shape. `\uXXXX` is a
 * valid JSON string escape, so every consumer still parses the identical value.
 *
 * U+2028 and U+2029 are escaped too: they are legal inside a JSON string but
 * are line terminators to a JavaScript parser, which matters for anything that
 * eval-parses the block.
 */
const NEEDS_ESCAPE = /[<>&\u2028\u2029]/g;

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(
    NEEDS_ESCAPE,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
