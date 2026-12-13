/**
 * OWNER: atelier-identity. ATELIER 3D typography v2 (redesign D-018; docs/design-system.md §Type).
 *
 *   --ff-display  Pliant (variable: wght 100–900, wdth 100–125, roman + italic) — oversized campaign type,
 *                 headlines, the studio's large numerals. Heavy (800–900) for composition, 500–600 for headings.
 *   --ff-text     Onest (variable: wght 100–900) — every product/UI string and reading text.
 *   --ff-mono     Atelier Mono = IBM Plex Mono 2.3 subset (+ ⌘⇧⌥⌃⏎⌫⎋⇥ from Fira Code) — technical only:
 *                 version ids, hex, hashes, measurements, keyboard shortcuts. Never decorative microcopy.
 *
 * All three cover English, Russian (native Cyrillic, incl. Uzbek Cyrillic) and Uzbek Latin ʻ U+02BB / ʼ U+02BC.
 * Self-hosted WOFF2 subsets; licences OFL-1.1 (src/styles/fonts/<family>/OFL*.txt).
 * Preloading: text + display roman. Display italic and mono load on demand.
 */
import localFont from "next/font/local";

const atelierDisplay = localFont({
  src: [{ path: "./fonts/pliant/Pliant-Roman.var.woff2", style: "normal" }],
  weight: "100 900",
  display: "swap",
  variable: "--ff-display",
  adjustFontFallback: "Arial",
  fallback: ["system-ui", "Arial", "sans-serif"],
  declarations: [
    { prop: "font-family", value: "atelierDisplay" },
    { prop: "font-stretch", value: "100% 125%" },
  ],
});

/* Same @font-face family as `atelierDisplay`, so `font-style: italic` resolves here. Not preloaded. */
const displayItalic = localFont({
  src: [{ path: "./fonts/pliant/Pliant-Italic.var.woff2", style: "italic" }],
  weight: "100 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  /* Only declares a variable (never applies font-family), so the class can sit on <html> safely. */
  variable: "--ff-display-italic",
  declarations: [
    { prop: "font-family", value: "atelierDisplay" },
    { prop: "font-stretch", value: "100% 125%" },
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
