# ATELIER 3D brand marks (atelier-identity)

## Wordmark

"ATELIER" is set in **Pliant**, heavy and extended (v2 campaign voice). "3D" is set in Atelier Mono (the technical voice)
as a top-aligned edition mark. Fashion × technology lives in the mark itself. (v1 used Noto Serif Display; superseded by D-018.)

The wordmark is outlined from the brand fonts, so it never depends on font loading.

| File | Use |
|---|---|
| `atelier-wordmark-large-{ink,paper,current}.svg` | Mark ≥ 32 px tall: campaign moments, auth, footer (Pliant wdth 118, wght 820) |
| `atelier-wordmark-small-{ink,paper,current}.svg` | Mark < 32 px: header, studio top bar, email (Pliant wdth 112, wght 760, looser tracking) |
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
| `atelier-icon-small.svg` = `src/app/icon.svg`, `src/app/favicon.ico` (16: A, 32/48: A + 3D) | Browser tab. A heavy Pliant "A" (wdth 112, wght 900), because "3D" turns into noise at 16 px. |

Source: generated with HarfBuzz shaping (kerning) and fontTools outlines from the shipped OFL fonts. Logos made
with OFL fonts are permitted output; the fonts themselves are not embedded.

## Social preview

`og-default.jpg` (1200×630, v2): obsidian, the wordmark, "MAKE IT. PROVE IT." in Pliant 880, the lede, and the
graded campaign photograph `campaign/sculpted-pinstripe` (David Banjo, Unsplash License; re-rendered 13 Dec, word-spacing 0.2em). It is the default Open
Graph and Twitter image, wired in `src/app/layout.tsx`.
