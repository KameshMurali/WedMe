-- ============================================================================
-- scan-stored-payloads.sql
--
-- A one-off, STRICTLY READ-ONLY forensic scan of the production database.
--
-- WHY THIS EXISTS
--   Commit 663034b fixed a stored-XSS hole: every JSON-LD block on the public
--   wedding pages was built with JSON.stringify, which escapes " and \ but NOT
--   < > or /, so a stored value containing "</script>" closed the surrounding
--   <script type="application/ld+json"> element and the <script> that followed
--   it executed. src/lib/json-ld.ts now escapes [<>&\u2028\u2029] at the sink.
--
--   That fix stops the payload RENDERING. It does not remove anything already
--   stored. Rows written before the fix are still in the draft tables and
--   still inside already-published snapshots. They now render as inert escaped
--   text, so nothing is exploitable any more -- but whether anyone actually
--   used the window is a question only the data can answer. That is this scan.
--
-- WHAT IT DOES NOT DO
--   It writes nothing. Every statement is a SELECT, under a session-level
--   read-only guard. It takes no locks beyond the shared read locks any SELECT
--   takes. It prints no couple names, guest names, emails or phone numbers:
--   the row locators return ONLY the matched substring, which is the payload
--   itself, never the surrounding field value.
--
-- HOW TO RUN
--   psql "$DATABASE_URL" -f scripts/scan-stored-payloads.sql
--
--   Use the production connection string from the Vercel production
--   environment (DIRECT_URL, unpooled, is the better choice if both are to
--   hand; either works for reads). Query 0 prints the row counts first, so you
--   can see the size of what you are scanning before the scans run.
--
-- HOW IT FINDS COLUMNS
--   It carries NO hand-written column list, because a hand-written list is one
--   typo away from a silent false negative. It reads information_schema and
--   scans EVERY text / varchar / json / jsonb / text[] column in the public
--   schema -- 208 of them across 30 tables at the time of writing -- casting
--   each to text. Columns added later are picked up automatically. The only
--   exclusion is _prisma_migrations.
--
-- VERIFICATION (this script was tested both directions before being committed)
--   Against a fixture with planted payloads, on the real migrated schema, it
--   caught all of: a closing-tag breakout in Couple."partnerOneName"; mixed
--   case <ScRiPt> in Event."locationName"; whitespace-in-tag "< script >" in
--   Event."fullAddress"; a javascript: scheme in Event.title; <img onerror=>
--   in GuestMessage.message; <svg onload=> in WeddingSite.headline; a raw
--   U+2028 in GuestMessage."authorName"; and a payload nested deep inside
--   PublishSettings."publishedSnapshot" -- which query 4 then correctly dated
--   as live before the fix.
--
--   Against a clean fixture it returned ZERO rows from every query, with these
--   deliberately awkward but legitimate values present: "Kamesh & Monisha",
--   "2 < 3 and Tom & Jerry forever! <3", "R&D team sends love. 50% < 100%
--   happy", "Jean-Luc D'Arcy", "Siobhan O'Connor-Smith", "Mehndi & Sangeet",
--   "Dinner & dancing (black tie) - 7 < 9 pm", "Two hearts, 1 < 2 lifetimes",
--   and a published snapshot containing "valet 6pm-1am, & self-park next
--   door". Plain ampersands and lone angle brackets in prose do not trip it.
--
-- READING THE RESULT
--   Every query returning zero rows means no stored value looks like injected
--   markup, so the pre-fix window was not used. That is the expected outcome.
--
--   A hit in query 1, 3 or 5 wants triage, and query 4 says how urgent:
--   PublishSettings."publishedAt" earlier than 2026-12-12 21:24:43 UTC (when
--   the fix reached production, Vercel deployment
--   dpl_GuECKLc7Z6pNCTGEnBVVRdY4AcJp for commit 663034b) means that payload
--   was being SERVED to guests unescaped. Later than that, or a hit only in a
--   draft table, means it was stored but never rendered exploitably.
--
--   Query 2 is deliberately low-confidence; read its own header before acting.
-- ============================================================================

\pset footer off
\timing on

-- Read-only at SESSION level rather than one wrapping transaction, so that
-- each statement runs in its own read-only transaction and a failure in one
-- query cannot abort the ones after it.
SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;

-- ---------------------------------------------------------------------------
-- A NOTE ON THE PATTERNS BELOW
--
-- Each query declares its own patterns in a leading CTE named "pat", as plain
-- '...' string literals. They are NOT hoisted into psql \set variables: \set
-- strips backslashes from its argument, which silently turns "\+ADw-" into
-- "+ADw-" (a quantifier with no operand) and "expression\(" into
-- "expression(" (unbalanced parens), and every query then fails with "invalid
-- regular expression". Verified the hard way.
--
-- With standard_conforming_strings on -- the default, and the case on Supabase
-- -- backslashes inside a plain '...' literal pass through untouched, so "\("
-- reaches the regex engine as an escaped literal paren, which is what is
-- wanted. Raw U+2028 / U+2029 are matched with a separate LIKE against an E''
-- string rather than inside the regex, because that form is proven and relies
-- on no assumption about \u escapes inside a bracket expression.
--
-- Queries 1 and 3 must agree: 1 counts with "raw_re", 3 excerpts the same hits
-- with "excerpt_re". If you change one, change the other.
--
-- The alternatives, and why each is where it is:
--   raw_re (HIGH confidence -- would have executed)
--     </?[sp]*(tag)[sp/>]   an opening or closing tag for an element that can
--                           run script or fetch a URL. The trailing character
--                           class is what keeps "2 < 3" clean -- a bare "<"
--                           followed by prose does not match -- while the
--                           leading [[:space:]]* still catches "< script >".
--     on<name>= , srcdoc= , formaction=   inline handler / attribute vectors.
--     javascript: , vbscript: , &colon;   script URL schemes, incl. the
--                           entity-split "javascript&colon;" evasion.
--     \+ADw-                UTF-7 encoding of "<". No benign use whatsoever.
--     data:text/html , data:image/svg     document/script-bearing data URLs.
--     @import , expression( CSS-side execution.
--   enc_re (LOW confidence -- probe evidence only, never executable here)
--     entity, percent and \u-escaped forms, plus "<!--" and "-->". "-->" sits
--     here rather than in raw_re precisely because a schedule legitimately
--     written as "6pm --> 11pm" would otherwise be flagged.
--   js_re (HIGH confidence -- script bodies; no field has a reason to hold one)
--   css_re (theme/palette columns ONLY -- ";" and "}" break out of an inline
--     style declaration and have no legitimate use in a colour token, which
--     makes this precise here and hopeless against free prose)
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- QUERY 0 -- preflight. What are we about to scan?
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 0. scan surface =========================================='

SELECT
  (SELECT count(*) FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      AND table_name <> '_prisma_migrations')                      AS tables,
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'
      AND ( data_type IN ('text','character varying','json','jsonb')
            OR (data_type = 'ARRAY' AND udt_name IN ('_text','_varchar')) ))
                                                                   AS columns_scanned,
  (SELECT count(*) FROM "Couple")                                  AS couples,
  (SELECT count(*) FROM "WeddingSite")                             AS sites,
  (SELECT count(*) FROM "PublishSettings" WHERE "publishedSnapshot" IS NOT NULL)
                                                                   AS published_snapshots,
  (SELECT count(*) FROM "GuestMessage")                            AS guest_messages,
  (SELECT count(*) FROM "GuestUpload")                             AS guest_uploads,
  (SELECT count(*) FROM "AnalyticsEvent")                          AS analytics_rows;

-- ---------------------------------------------------------------------------
-- QUERY 1 -- HIGH CONFIDENCE. Raw markup, event handlers, script URL schemes,
-- CSS execution, and the raw JS line terminators U+2028 / U+2029 (which end a
-- JavaScript line even inside a string literal, so they can break a script
-- body with no angle bracket involved at all).
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 1. HIGH CONFIDENCE: raw markup / handlers / script URLs =='
\echo '    (zero rows here is the good outcome)'

WITH pat AS (
  SELECT
         '(</?[[:space:]]*(script|img|svg|iframe|object|embed|style|body|input|video|audio|source|form|meta|base|link|math|details|marquee)[[:space:]/>])|([[:<:]]on[a-z]{3,20}[[:space:]]*=)|([[:<:]](srcdoc|formaction)[[:space:]]*=)|((java|vb)script[[:space:]]*:)|(&colon;)|(\+ADw-)|(data[[:space:]]*:[[:space:]]*(text/html|image/svg))|(@import)|(expression[[:space:]]*\()'::text AS raw_re
)
SELECT table_name, column_name, hits
FROM (
  SELECT c.table_name,
         c.column_name,
         (xpath('/row/c/text()',
           query_to_xml(
             format(
               'select count(*) as c from %I.%I where (%I)::text ~* %L or (%I)::text like %L or (%I)::text like %L',
               c.table_schema, c.table_name,
               c.column_name, pat.raw_re,
               c.column_name, E'%\u2028%',
               c.column_name, E'%\u2029%'
             ), false, true, '')
         ))[1]::text::bigint AS hits
  FROM information_schema.columns c
  CROSS JOIN pat
  WHERE c.table_schema = 'public'
    AND c.table_name <> '_prisma_migrations'
    AND ( c.data_type IN ('text','character varying','json','jsonb')
          OR (c.data_type = 'ARRAY' AND c.udt_name IN ('_text','_varchar')) )
) s
WHERE hits > 0
ORDER BY hits DESC, table_name, column_name;

-- ---------------------------------------------------------------------------
-- QUERY 2 -- LOW CONFIDENCE. Encoded probes and HTML comments. Read the ENC_RE
-- comment above before acting on anything here: these were never executable in
-- a JSON-LD body, and "-->" has a benign use as an arrow.
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 2. LOW CONFIDENCE: encoded probes / HTML comments ========'
\echo '    (not executable in a JSON-LD body -- probe evidence only)'

WITH pat AS (
  SELECT
         '(&(lt|#0*60|#x0*3c);[[:space:]]*/?[[:space:]]*(script|img|svg|iframe))|(%3[cC][[:space:]]*%?2?[fF]?[[:space:]]*(script|img|svg|iframe))|(\\u003[cC])|(\\u202[89])|(<!--)|(-->)'::text AS enc_re
)
SELECT table_name, column_name, hits
FROM (
  SELECT c.table_name,
         c.column_name,
         (xpath('/row/c/text()',
           query_to_xml(
             format(
               'select count(*) as c from %I.%I where (%I)::text ~* %L',
               c.table_schema, c.table_name,
               c.column_name, pat.enc_re
             ), false, true, '')
         ))[1]::text::bigint AS hits
  FROM information_schema.columns c
  CROSS JOIN pat
  WHERE c.table_schema = 'public'
    AND c.table_name <> '_prisma_migrations'
    AND ( c.data_type IN ('text','character varying','json','jsonb')
          OR (c.data_type = 'ARRAY' AND c.udt_name IN ('_text','_varchar')) )
) s
WHERE hits > 0
ORDER BY hits DESC, table_name, column_name;

-- ---------------------------------------------------------------------------
-- QUERY 3 -- row locator for query 1. Returns the row id and ONLY the matched
-- substring: substring(text FROM pattern) yields just the match, so the payload
-- is shown without the couple's name, the guest's name, their email, or the
-- rest of the field.
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 3. WHERE: row ids and the matched payload (PII redacted) =='

-- The payload travels back through XML, which re-encodes <, >, & on the ::text
-- cast. It must be decoded, or an ordinary raw payload displays as "&lt;script"
-- and reads like an encoded probe -- the exact distinction queries 1 and 2
-- exist to draw. &amp; is decoded LAST so a literal "&amp;lt;" in the data does
-- not collapse into "<".
WITH pat AS (
  SELECT
         '(</?[[:space:]]*(script|img|svg|iframe|object|embed|style|body|input|video|audio|source|form|meta|base|link|math|details|marquee)[[:space:]/>])|([[:<:]]on[a-z]{3,20}[[:space:]]*=)|([[:<:]](srcdoc|formaction)[[:space:]]*=)|((java|vb)script[[:space:]]*:)|(&colon;)|(\+ADw-)|(data[[:space:]]*:[[:space:]]*(text/html|image/svg))|(@import)|(expression[[:space:]]*\()'::text AS raw_re,
         '(?i)(?:</?[[:space:]]*(?:script|img|svg|iframe|object|embed|style|body|input|video|audio|source|form|meta|base|link|math|details|marquee)[[:space:]/>][^>]{0,80})|(?:[[:<:]]on[a-z]{3,20}[[:space:]]*=[^[:space:]>]{0,40})|(?:[[:<:]](?:srcdoc|formaction)[[:space:]]*=[^[:space:]>]{0,40})|(?:(?:java|vb)script[[:space:]]*:[^[:space:]]{0,40})|(?:&colon;[^[:space:]]{0,40})|(?:\+ADw-[^[:space:]]{0,40})|(?:data[[:space:]]*:[[:space:]]*(?:text/html|image/svg)[^[:space:]]{0,40})|(?:@import[^;]{0,40})|(?:expression[[:space:]]*\([^)]{0,40})'::text AS excerpt_re
)
SELECT (xpath('/row/t/text()', x))[1]::text   AS table_name,
       (xpath('/row/col/text()', x))[1]::text AS column_name,
       (xpath('/row/id/text()', x))[1]::text  AS row_id,
       replace(replace(replace(replace(replace(
         (xpath('/row/m/text()', x))[1]::text,
         '&lt;','<'), '&gt;','>'), '&quot;','"'), '&apos;',''''), '&amp;','&')
                                              AS matched_substring
FROM (
  SELECT unnest(xpath('/table/row',
           query_to_xml(
             format(
               'select %L as t, %L as col, id, coalesce(substring((%I)::text from %L), case when (%I)::text like %L then ''[raw U+2028 LINE SEPARATOR]'' when (%I)::text like %L then ''[raw U+2029 PARAGRAPH SEPARATOR]'' end, ''[matched but not excerptable]'') as m from %I.%I where (%I)::text ~* %L or (%I)::text like %L or (%I)::text like %L',
               c.table_name, c.column_name,
               c.column_name, pat.excerpt_re,
               c.column_name, E'%\u2028%',
               c.column_name, E'%\u2029%',
               c.table_schema, c.table_name,
               c.column_name, pat.raw_re,
               c.column_name, E'%\u2028%',
               c.column_name, E'%\u2029%'
             -- tableforest=false wraps the rows in <table>, which keeps the
             -- document well-formed for /table/row even when a column has no
             -- matches at all. tableforest=true yields a bare multi-root
             -- forest, and an empty one is an unparseable empty document.
             ), false, false, ''))) AS x
  FROM information_schema.columns c
  CROSS JOIN pat
  WHERE c.table_schema = 'public'
    AND c.table_name <> '_prisma_migrations'
    AND ( c.data_type IN ('text','character varying','json','jsonb')
          OR (c.data_type = 'ARRAY' AND c.udt_name IN ('_text','_varchar')) )
) q
ORDER BY 1, 2, 3;

-- ---------------------------------------------------------------------------
-- QUERY 4 -- severity. A payload inside a PUBLISHED snapshot was being served
-- to guests; a payload only in a draft table was not.
--
-- This dates hits by the COLUMN PublishSettings."publishedAt". Do NOT switch it
-- to the publishedAt *inside* the snapshot JSON: buildSnapshot reads that off
-- the row before the publish being performed overwrites it, so the value baked
-- into a snapshot is the time of the PREVIOUS publish, not of that one.
--
-- Note also that the column is jsonb, not json, and jsonb decodes \uXXXX
-- escapes at store time. A payload submitted as "\u003cscript\u003e" is stored
-- as the literal characters and ::text renders it as "<script>", so the raw
-- pattern catches it and there is no need to search the snapshot for the
-- escaped forms as well. U+2028/U+2029 are NOT escaped by jsonb's text output,
-- which is why the LIKE clauses below are still needed.
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 4. SEVERITY: was a flagged snapshot live before the fix? ='

WITH pat AS (
  SELECT
         '(</?[[:space:]]*(script|img|svg|iframe|object|embed|style|body|input|video|audio|source|form|meta|base|link|math|details|marquee)[[:space:]/>])|([[:<:]]on[a-z]{3,20}[[:space:]]*=)|([[:<:]](srcdoc|formaction)[[:space:]]*=)|((java|vb)script[[:space:]]*:)|(&colon;)|(\+ADw-)|(data[[:space:]]*:[[:space:]]*(text/html|image/svg))|(@import)|(expression[[:space:]]*\()'::text AS raw_re,
         '(?i)(?:</?[[:space:]]*(?:script|img|svg|iframe|object|embed|style|body|input|video|audio|source|form|meta|base|link|math|details|marquee)[[:space:]/>][^>]{0,80})|(?:[[:<:]]on[a-z]{3,20}[[:space:]]*=[^[:space:]>]{0,40})|(?:[[:<:]](?:srcdoc|formaction)[[:space:]]*=[^[:space:]>]{0,40})|(?:(?:java|vb)script[[:space:]]*:[^[:space:]]{0,40})|(?:&colon;[^[:space:]]{0,40})|(?:\+ADw-[^[:space:]]{0,40})|(?:data[[:space:]]*:[[:space:]]*(?:text/html|image/svg)[^[:space:]]{0,40})|(?:@import[^;]{0,40})|(?:expression[[:space:]]*\([^)]{0,40})'::text AS excerpt_re,
         '(document[[:space:]]*\.[[:space:]]*(cookie|domain|write))|(String[[:space:]]*\.[[:space:]]*fromCharCode)|([[:<:]](eval|atob|alert|prompt|confirm)[[:space:]]*\()|([[:<:]]localStorage[[:space:]]*\.)|(window[[:space:]]*\.[[:space:]]*location)|([[:<:]]fetch[[:space:]]*\([[:space:]]*.{0,4}http)'::text AS js_re
)
SELECT ps.id                                   AS publish_settings_id,
       ws.slug,
       ps.status,
       ps."publishedAt",
       CASE
         WHEN ps."publishedAt" IS NULL
           THEN 'never published'
         WHEN ps."publishedAt" < timestamptz '2026-12-12 21:24:43+00'
           THEN 'LIVE BEFORE THE FIX -- was rendering unescaped'
         ELSE 'published after the fix -- rendered escaped and inert'
       END                                     AS exposure,
       substring(ps."publishedSnapshot"::text from pat.excerpt_re)
                                               AS matched_substring
FROM "PublishSettings" ps
JOIN "WeddingSite" ws ON ws.id = ps."weddingSiteId"
CROSS JOIN pat
WHERE ps."publishedSnapshot" IS NOT NULL
  AND ( ps."publishedSnapshot"::text ~* pat.raw_re
        OR ps."publishedSnapshot"::text ~* pat.js_re
        OR ps."publishedSnapshot"::text LIKE E'%\u2028%'
        OR ps."publishedSnapshot"::text LIKE E'%\u2029%' )
ORDER BY ps."publishedAt" NULLS LAST;

-- ---------------------------------------------------------------------------
-- QUERY 5 -- HIGH CONFIDENCE and unambiguous: stored JavaScript payload
-- bodies. Separate from query 1 because a hit here needs no interpretation --
-- no wedding field has a legitimate reason to contain document.cookie or
-- String.fromCharCode.
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 5. HIGH CONFIDENCE: stored JavaScript payload bodies ====='

WITH pat AS (
  SELECT
         '(document[[:space:]]*\.[[:space:]]*(cookie|domain|write))|(String[[:space:]]*\.[[:space:]]*fromCharCode)|([[:<:]](eval|atob|alert|prompt|confirm)[[:space:]]*\()|([[:<:]]localStorage[[:space:]]*\.)|(window[[:space:]]*\.[[:space:]]*location)|([[:<:]]fetch[[:space:]]*\([[:space:]]*.{0,4}http)'::text AS js_re,
         '(?i)(?:document[[:space:]]*\.[[:space:]]*(?:cookie|domain|write)[^[:space:]]{0,30})|(?:String[[:space:]]*\.[[:space:]]*fromCharCode[^[:space:]]{0,30})|(?:[[:<:]](?:eval|atob|alert|prompt|confirm)[[:space:]]*\([^)]{0,30})|(?:[[:<:]]localStorage[[:space:]]*\.[^[:space:]]{0,30})|(?:window[[:space:]]*\.[[:space:]]*location[^[:space:]]{0,30})|(?:[[:<:]]fetch[[:space:]]*\([^)]{0,30})'::text AS js_excerpt_re
)
SELECT (xpath('/row/t/text()', x))[1]::text   AS table_name,
       (xpath('/row/col/text()', x))[1]::text AS column_name,
       (xpath('/row/id/text()', x))[1]::text  AS row_id,
       replace(replace(replace(replace(replace(
         (xpath('/row/m/text()', x))[1]::text,
         '&lt;','<'), '&gt;','>'), '&quot;','"'), '&apos;',''''), '&amp;','&')
                                              AS matched_substring
FROM (
  SELECT unnest(xpath('/table/row',
           query_to_xml(
             format(
               'select %L as t, %L as col, id, substring((%I)::text from %L) as m from %I.%I where (%I)::text ~* %L',
               c.table_name, c.column_name,
               c.column_name,
               pat.js_excerpt_re,
               c.table_schema, c.table_name,
               c.column_name, pat.js_re
             ), false, false, ''))) AS x
  FROM information_schema.columns c
  CROSS JOIN pat
  WHERE c.table_schema = 'public'
    AND c.table_name <> '_prisma_migrations'
    AND ( c.data_type IN ('text','character varying','json','jsonb')
          OR (c.data_type = 'ARRAY' AND c.udt_name IN ('_text','_varchar')) )
) q
ORDER BY 1, 2, 3;

-- ---------------------------------------------------------------------------
-- QUERY 6 -- the theme and palette columns, which are interpolated into an
-- inline style attribute and CSS custom properties. They should hold nothing
-- but colour tokens and keywords, so ";" or "}" in one is a CSS breakout
-- attempt rather than content. Narrow by design: this pattern would be useless
-- against free prose and is only applied to these columns.
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 6. CSS breakout in theme / palette columns ==============='

WITH pat AS (
  SELECT
         '[;{}<>"\\]|(url[[:space:]]*\()|(@import)|(expression[[:space:]]*\()'::text AS css_re
)
SELECT (xpath('/row/t/text()', x))[1]::text   AS table_name,
       (xpath('/row/col/text()', x))[1]::text AS column_name,
       (xpath('/row/id/text()', x))[1]::text  AS row_id,
       replace(replace(replace(replace(replace(
         (xpath('/row/v/text()', x))[1]::text,
         '&lt;','<'), '&gt;','>'), '&quot;','"'), '&apos;',''''), '&amp;','&')
                                              AS stored_value
FROM (
  SELECT unnest(xpath('/table/row',
           query_to_xml(
             format(
               'select %L as t, %L as col, id, left((%I)::text, 120) as v from %I.%I where (%I)::text ~* %L',
               c.table_name, c.column_name, c.column_name,
               c.table_schema, c.table_name,
               c.column_name, pat.css_re
             ), false, false, ''))) AS x
  FROM information_schema.columns c
  CROSS JOIN pat
  WHERE c.table_schema = 'public'
    -- TEXT columns only. The jsonb theme columns are handled by query 7
    -- below, because a jsonb value cast to text always contains {, } and "
    -- and so would match CSS_RE on every single row.
    AND ( (c.table_name = 'SiteTheme'      AND c.data_type IN ('text','character varying'))
       OR (c.table_name = 'TemplatePreset' AND c.column_name = 'previewGradient') )
) q
ORDER BY 1, 2, 3;

-- ---------------------------------------------------------------------------
-- QUERY 7 -- the one jsonb colour column, checked per array ELEMENT rather
-- than as serialized JSON, for the reason noted above. DressCodeGuide.palette
-- is written as an array of colour strings and is rendered into a
-- backgroundColor style on the public dress-code section.
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 7. CSS breakout in DressCodeGuide.palette elements ======='

WITH pat AS (
  SELECT
         '[;{}<>"\\]|(url[[:space:]]*\()|(@import)|(expression[[:space:]]*\()'::text AS css_re
)
SELECT g.id AS dress_code_guide_id,
       g."weddingSiteId",
       elem.value AS palette_entry
FROM "DressCodeGuide" g
CROSS JOIN pat
CROSS JOIN LATERAL jsonb_array_elements_text(g.palette) AS elem(value)
WHERE g.palette IS NOT NULL
  AND jsonb_typeof(g.palette) = 'array'
  AND elem.value ~* pat.css_re
ORDER BY g.id;

-- ---------------------------------------------------------------------------
-- QUERY 8 -- CSS breakout in the theme block of a PUBLISHED snapshot. Query 6
-- covers the SiteTheme draft row; this covers what was actually served, which
-- can differ. css_re cannot be run against the serialized snapshot, because a
-- jsonb value cast to text always contains "{", "}" and a double quote and
-- would therefore match on every row -- so the theme values are pulled out
-- field by field with jsonb_each_text and tested individually.
-- ---------------------------------------------------------------------------
\echo ''
\echo '=== 8. CSS breakout in a published snapshot theme ============'

WITH pat AS (
  SELECT
         '[;{}<>"\\]|(url[[:space:]]*\()|(@import)|(expression[[:space:]]*\()'::text AS css_re
)
SELECT ps.id             AS publish_settings_id,
       ws.slug,
       ps."publishedAt",
       CASE
         WHEN ps."publishedAt" IS NULL
           THEN 'never published'
         WHEN ps."publishedAt" < timestamptz '2026-12-12 21:24:43+00'
           THEN 'LIVE BEFORE THE FIX -- was rendering unescaped'
         ELSE 'published after the fix -- rendered escaped and inert'
       END               AS exposure,
       t.key             AS theme_field,
       left(t.value, 120) AS stored_value
FROM "PublishSettings" ps
JOIN "WeddingSite" ws ON ws.id = ps."weddingSiteId"
CROSS JOIN pat
CROSS JOIN LATERAL jsonb_each_text(ps."publishedSnapshot" -> 'theme') AS t(key, value)
WHERE ps."publishedSnapshot" IS NOT NULL
  AND jsonb_typeof(ps."publishedSnapshot" -> 'theme') = 'object'
  AND t.value ~* pat.css_re
ORDER BY ps."publishedAt" NULLS LAST, t.key;

\echo ''
\echo '=== scan complete. ============================================='
\echo 'Queries 1, 3, 4, 5, 6, 7 and 8 all empty = the window was not used.'
\echo 'Query 2 is low confidence and can fire on benign content such as a'
\echo 'schedule written "6pm --> 11pm". Read its header before acting on it.'
