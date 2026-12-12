/**
 * OWNER: atelier-identity. ATELIER 3D typography (decision D-identity-1, docs/design-system.md §Type).
 *
 *   --ff-display  Noto Serif Display (variable: wght 200–700, wdth 62.5–100, roman + italic)
 *                 editorial display only — mastheads use the condensed width (font-stretch 62.5–75 %)
 *   --ff-text     Onest (variable: wght 100–900) — UI, workspace and reading text
 *   --ff-mono     Atelier Mono = IBM Plex Mono 2.3 subset (300/400/500 + italic) — data, codes, hashes,
 *                 measurements, credits. Renamed internally because "Plex" is an OFL Reserved Font Name.
 *
 * All files are self-hosted WOFF2 subsets (Basic Latin, Latin-1, Latin Ext-A, Uzbek ʻ U+02BB / ʼ U+02BC,
 * Cyrillic U+0400–04FF incl. Uzbek Ўў Ққ Ғғ Ҳҳ, punctuation, №, arrows). Licences: OFL-1.1, see
 * src/styles/fonts/<family>/OFL.txt. Rebuild instructions: docs/research/typography-icons.md.
 *
 * Preloading: only the text face and the roman display face are preloaded (above-the-fold on every page).
 * The display italic and the mono load on demand (font-display: swap) to keep the critical path small.
 */
import localFont from "next/font/local";

const atelierDisplay = localFont({
  src: [{ path: "./fonts/noto-serif-display/NotoSerifDisplay-Roman.var.woff2", style: "normal" }],
  weight: "200 700",
  display: "swap",
  variable: "--ff-display",
  adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "Times New Roman", "serif"],
  declarations: [
    { prop: "font-family", value: "atelierDisplay" },
    { prop: "font-stretch", value: "62.5% 100%" },
  ],
});

/* Same @font-face family name as `atelierDisplay`, so `font-style: italic` resolves to this file. Not preloaded. */
const displayItalic = localFont({
  src: [{ path: "./fonts/noto-serif-display/NotoSerifDisplay-Italic.var.woff2", style: "italic" }],
  weight: "200 700",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  /* Only declares a variable (never applies font-family), so the class can sit on <html> safely. */
  variable: "--ff-display-italic",
  declarations: [
    { prop: "font-family", value: "atelierDisplay" },
    { prop: "font-stretch", value: "62.5% 100%" },
  ],
});

const text = localFont({
  src: [{ path: "./fonts/onest/Onest.var.woff2", style: "normal" }],
  weight: "100 900",
  display: "swap",
  variable: "--ff-text",
  adjustFontFallback: "Arial",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

const mono = localFont({
  src: [
    { path: "./fonts/atelier-mono/AtelierMono-Light.woff2", weight: "300", style: "normal" },
    { path: "./fonts/atelier-mono/AtelierMono-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/atelier-mono/AtelierMono-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/atelier-mono/AtelierMono-Italic.woff2", weight: "400", style: "italic" },
  ],
  display: "swap",
  preload: false,
  variable: "--ff-mono",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

/** Class names that declare --ff-display, --ff-text and --ff-mono on <html>. */
export const fontVariables = `${atelierDisplay.variable} ${displayItalic.variable} ${text.variable} ${mono.variable}`;
