# Garland

The roses of the Floral Romantic stationery (`suite: "garland"`, styled in
`src/app/wedding-suite.css`). They are ours: modelled, planted, lit and rendered
by `scripts/garland/roses.py`, with nothing traced or bought.

| file | where |
|---|---|
| `corner.webp`, `corner-small.webp` | a spray for the top left corner, mirrored in CSS for the others |
| `swag-small.webp` | under the headings that open a new part |
| `wreath.webp` | round the couple's initials |

To plant them differently, change the scenes at the foot of the script and run
`python3 scripts/garland/roses.py corner swag wreath` (numpy, scipy, Pillow; about
a minute each), then resize to these files. The colours are muted on purpose:
blush, ivory, dusty rose and sage.
