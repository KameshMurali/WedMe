import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { test, expect } from "@playwright/test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { serializeJsonLd } from "../src/lib/json-ld";

/**
 * Guards the JSON-LD blocks against script-element breakout.
 *
 * `JSON.stringify` escapes `"` and `\` but NOT `<`, `>` or `&`, and the HTML
 * tokenizer ends a <script> at the first `</script>` regardless of it sitting
 * inside a JSON string. Couple-controlled fields reach eight of these blocks on
 * the public tenant pages, and those fields are bounded by LENGTH only
 * (`z.string().min(2).max(80)` in src/lib/validations/engagement.ts) — the
 * breakout payload below is 48 characters.
 *
 * The app's CSP is not the control: next.config.ts ships
 * `script-src 'self' 'unsafe-inline'`, which permits an injected inline script,
 * and `img-src 'self' data: blob: https:`, which permits exfiltration.
 *
 * These tests need no database and no browser except where noted, so they run
 * in CI as-is.
 */

const BREAKOUT = '</script><script>alert(document.domain)</script>';

test("the breakout payload fits the field that carries it", () => {
  // src/lib/validations/engagement.ts caps partnerOneName at 80 characters with
  // no charset restriction. If that cap ever drops below the payload length,
  // this is worth revisiting — but length has never been the control.
  expect(BREAKOUT.length).toBeLessThanOrEqual(80);
});

test("JSON.stringify alone DOES break out — this is the bug being guarded", () => {
  // A negative control. If this ever stops holding, the premise changed and the
  // rest of this file needs rereading rather than deleting.
  const raw = JSON.stringify({ name: BREAKOUT });
  expect(raw).toContain("</script>");
});

test("serializeJsonLd escapes every character that can end a script element", () => {
  const safe = serializeJsonLd({ name: BREAKOUT });

  expect(safe).not.toContain("<");
  expect(safe).not.toContain(">");
  expect(safe).not.toContain("</script");
});

test("serializeJsonLd escapes & and the JS line terminators", () => {
  const safe = serializeJsonLd({ amp: "Tom & Jerry", ls: "a\u2028b", ps: "a\u2029b" });

  expect(safe).not.toContain("&");
  expect(safe).not.toContain("\u2028");
  expect(safe).not.toContain("\u2029");
});

test("escaping changes the bytes but never the parsed value", () => {
  // \uXXXX is a valid JSON string escape, so every consumer — crawlers included
  // — still reads the identical string. An escape that corrupted the value
  // would trade an XSS for broken structured data.
  const data = {
    name: BREAKOUT,
    amp: "Tom & Jerry",
    gt: "a>b",
    nested: { deep: ["<b>", "&amp;"] },
  };

  expect(JSON.parse(serializeJsonLd(data))).toEqual(data);
});

test("rendered through React, the script element stays a single element", () => {
  const element = React.createElement("script", {
    type: "application/ld+json",
    dangerouslySetInnerHTML: { __html: serializeJsonLd({ name: BREAKOUT }) },
  });

  const markup = renderToStaticMarkup(element);

  expect(markup.match(/<\/script>/g)).toHaveLength(1);
  expect(markup).not.toMatch(/<script>/);

  const inner = markup
    .replace(/^<script type="application\/ld\+json">/, "")
    .replace(/<\/script>$/, "");
  expect(() => JSON.parse(inner)).not.toThrow();
  expect(JSON.parse(inner).name).toBe(BREAKOUT);
});

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...sourceFiles(full));
    } else if (/\.tsx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

test("no source file hand-rolls a JSON-LD script element", () => {
  // The real regression guard. The component in src/components/json-ld.tsx is
  // the only sanctioned place the raw pattern may appear; anywhere else and the
  // escaping is bypassed. This is a source-level assertion precisely because a
  // rendered-page check only catches it when the DATA happens to contain `<`.
  // These two files ARE the mechanism: the component holds the one sanctioned
  // dangerouslySetInnerHTML, and both quote the banned pattern in their doc
  // comments to explain what they exist to prevent. Excluded by exact path
  // rather than by stripping comments, because a naive comment stripper
  // truncates at the "//" in a URL and would hide a real violation.
  const sanctioned = new Set([
    path.resolve("src/components/json-ld.tsx"),
    path.resolve("src/lib/json-ld.ts"),
  ]);
  const offenders: string[] = [];

  for (const file of sourceFiles(path.resolve("src"))) {
    if (sanctioned.has(file)) continue;
    const text = readFileSync(file, "utf8");
    if (/application\/ld\+json/.test(text) || /dangerouslySetInnerHTML[\s\S]{0,120}JSON\.stringify/.test(text)) {
      offenders.push(path.relative(process.cwd(), file));
    }
  }

  expect(
    offenders,
    `These files emit JSON-LD or feed JSON.stringify into dangerouslySetInnerHTML directly. ` +
      `Use <JsonLd data={...} /> from @/components/json-ld instead — it escapes ` +
      `< > & U+2028 U+2029, without which a value containing </script> opens an executing ` +
      `script element on the shared production origin.`,
  ).toEqual([]);
});

// Pages that actually emit a JSON-LD block and render with no database.
// /kammonbeginnings is the static demo snapshot; the rest are marketing.
const PAGES_WITH_JSONLD = [
  "/",
  "/pricing",
  "/about",
  "/templates",
  "/kammonbeginnings/story",
  "/kammonbeginnings/events",
  "/kammonbeginnings/schedule",
  "/kammonbeginnings/rsvp",
  "/kammonbeginnings/gallery",
  "/kammonbeginnings/experience",
  "/kammonbeginnings/registry",
];

for (const route of PAGES_WITH_JSONLD) {
  test(`${route}: every JSON-LD block parses and holds no raw markup`, async ({ request }) => {
    const html = await (await request.get(route)).text();

    const blocks = [
      ...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
    ].map((match) => match[1]);

    expect(blocks.length, `${route} should still emit at least one JSON-LD block`).toBeGreaterThan(0);

    for (const block of blocks) {
      expect(() => JSON.parse(block), `a JSON-LD block on ${route} did not parse`).not.toThrow();
      expect(block, `a JSON-LD block on ${route} contains raw markup`).not.toContain("<");
    }
  });
}
