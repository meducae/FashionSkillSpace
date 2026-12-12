# ATELIER 3D brand marks (atelier-identity)

## Wordmark

"ATELIER" is set in Noto Serif Display (condensed Didone, the editorial voice). "3D" is set in Atelier Mono
(IBM Plex Mono, the technical voice) as a top-aligned edition mark. Fashion × technology lives in the mark itself.

The wordmark is outlined from the brand fonts, so it never depends on font loading.

| File | Use |
|---|---|
| `atelier-wordmark-large-{ink,paper,current}.svg` | Mark ≥ 32 px tall: landing masthead area, auth, footer feature (wdth 66, wght 360) |
| `atelier-wordmark-small-{ink,paper,current}.svg` | Mark < 32 px: header, workspace top bar, email, OG (wdth 80, wght 520; hairlines survive) |
| React: `import { Wordmark } from "@/icons/wordmark"` | `<Wordmark height={16} />` picks the master automatically and uses currentColor |

Rules:
- Clear space: at least the height of "3D" on all sides.
- Minimum size: 10 px cap height on screen.
- Colour: ink on paper, paper on ink or studio. Never madder for the whole mark. Madder may underline it once in
  an editorial moment.
- Never re-type the mark in live text, stretch it, outline it or add effects.
- Inside a link, keep a visible or `aria-label` text of "ATELIER 3D" (WCAG 2.5.3), or render `<Wordmark />` with
  its own role="img" name.

## App icon

| File | Use |
|---|---|
| `atelier-icon.svg`, `atelier-icon-512.png`, `src/app/apple-icon.png` (180) | "A" + "3D" edition mark, paper on ink. Home screen, PWA, social avatar. |
| `atelier-icon-small.svg` = `src/app/icon.svg`, `src/app/favicon.ico` (16: A, 32/48: A + 3D) | Browser tab. A heavier "A" (wdth 84, wght 700) because "3D" turns into noise at 16 px. |

Source: generated with HarfBuzz shaping (kerning) and fontTools outlines from the shipped OFL fonts. Logos made
with OFL fonts are permitted output; the fonts themselves are not embedded.

## Social preview

`og-default.jpg` (1200×630): issue line, wordmark, lede and the CC0 robe image (The Met, obj. 85503). Use it as the
default Open Graph and Twitter image. Its alt text is the lede: "ATELIER 3D — design garments in real 3D. Every
change is a version. Every version has authors."
