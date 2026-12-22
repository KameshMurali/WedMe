# Template previews

One 16:9 WebP per design, 960x540, shown by the homepage grid
(`src/app/page.tsx`), the `/templates` index and the design picker in the
dashboard. ~550KB for all sixteen, loaded lazily.

They are pictures of the design as it stands, so they go stale whenever a
design changes. Each one shows the opening of the home page at laptop width with
the design's OWN photograph, because the sample couple's photo would make
sixteen designs look like one.

## Regenerating

On a preview deployment (or a local `next build && next start` with the dev
harness on), open four designs at a time:

```
/dev/wall?view=home-plain&w=1440&h=850&scale=0.555&keys=temple-gold,marigold-festive,emerald-pearl,kolam-blush
```

Wait for the photographs, take each frame below its "sample wedding" strip
enlarged to at least 960 pixels wide, and save it at 960x540, WebP quality 82. Then open the files and look at
them. A stylesheet that failed to load still answers 200, and an earlier run
shipped sixteen unstyled pictures that way.

`shots.mjs` in the repository root is the older script for the previous layouts
and needs its measurements redone before it is used again.

## `hero/`

The photograph each design uses until the couple add their own. They are ours,
generated for this product, not the sample couple's and not hotlinked. If you
replace one, give it a NEW file name: `next/image` caches by address, so the old
picture keeps being served under the old one.
