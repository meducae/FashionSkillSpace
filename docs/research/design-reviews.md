# Art-direction review log (atelier-identity, Milestone 3)

Each review: screen · date · how it was seen · notes sent (owner) · status. The rules referenced are in
`docs/design-system.md`. Screenshots live in `.sessions/shots/atelier-identity/` (not committed).

## 2026-12-13

### `/internal/design` — component style guide (atelier-components)
Seen at 1440 px on both surfaces via the render service.
Notes sent:
1. Danger is quiet at rest; filled only in the confirm.
2. No tinted icon tiles.
3. Status: the icon carries the tone, the label stays ink-2.
4. "V12" in mono and "Save version" (no git verbs).
5. Inset ring on pale swatches.
6. No disabled AI tab; show the unavailable reason inside the tab.
7. Studio invalid field: full error box plus mark.
8. "Oʻzbekcha" with U+02BB.
9. Kbd glyphs: ⌘⇧⌥⌃⏎⌫⎋⇥ added to Atelier Mono.

**Status: all implemented and re-verified.**

### `/` — landing (atelier-uipub)
Seen at 1440 px (full page and scrolled in Chrome) and 390 px.
Notes sent:
1. Scroll reveals hide content without JS; render visible on the server.
2. The masthead should be the wordmark lockup (mono "3D").
3. The hero image is letterboxed: crop or size it to its aspect ratio.
4. The empty left column in the dark band: show the three beats.
5. Version ids "V2", not "V02".
6. Mobile: image directly under the masthead.

**Status: sent; awaiting re-shoot.**

### `/discover` (atelier-uipub)
Notes sent:
1. The "preview not rendered" box dominates: use the colour-strip fallback.
2. A single piece should use a feature layout.
3. Mobile: filters collapse into a disclosure.
4. Keep the evidence bands.

**Status: sent.**

### `/projects/p-tola-city-dress` and the atelier (atelier-uiws)
Seen signed in as the demo designer, on the stub viewport.
Notes sent:
1. Filmstrip "No preview yet" ×6: use colour strips.
2. Hex in mono.
3. The working-copy label must not overlap the garment.
4. Default stage is `bg-viewport`.
5. Unsaved = dashed line-strong; AI = dashed verdigris; madder only for the Line head.
6. Pins get a background ring.
7. Plan status shown by colour only.
8. Credits masthead: keep.

**Status: sent.**

### `/projects/p-tola-city-dress/reviews/r-city-2` — sign-off review (atelier-uiws)
Notes sent:
1. "Original" → "As authored".
2. Uppercase hex.
3. "History verified" becomes a linked hash-chain label.
4. Criteria and reviewer in the empty right column for the requester.
5. Compare split handle.

**Status: sent. Strongest screen so far.**

### Product-wide rules added from the reviews
- Identifiers: `V6` (no padding), 7-character hashes, uppercase hex, all in mono (design-system §4).
- 3D stage and colour accuracy, for codex-engine (design-system §11), relayed through the lead.

### `/u/nilufar`, `/houses/tola`, `/briefs/b-tola-ss27` (atelier-uipub)
Seen at 1440 px. Excellent.
Notes sent:
1. Make the house colour stripe a rule for house-context pages only.
2. Keep the Folio anti-volume line as is.
3. The Folio selected-work placeholder should use the colour strip, then the 3D viewer.
4. Optional: condensed Folio name.

**Status: sent.**

### Social preview
`public/brand/og-default.jpg` (1200×630) was wired by the lead in `src/app/layout.tsx` (openGraph + twitter
summary_large_image).

### Re-review: workspace, project and review pages (atelier-uiws)
uiws applied every note.
- Colour-strip thumbnails, mono uppercase hex, the working-copy badge, the dashed unsaved tile, toned plan status.
- Review page: hash-chain label and the requester column showing the reviewer and criteria weights.
- **Approved.** The save dialog has two follow-ups: the footer button overflows the panel and is silently dimmed,
  and the AI glyph should be in `text-ai`.

Lead-file requests raised:
- `DEFAULT_PRESENTATION.background` → neutral `#2A2A2A` (colour-critical stage).
- `ViewportAnnotation.color?` so pins match presence colours.

### Re-review: landing and discover (atelier-uipub)
All 7 points were implemented and verified with fresh captures at 1440 px full page and 390 px.
- No JS-dependent hidden content.
- The wordmark is the masthead.
- Cover-cropped hero, image first on phones.
- The dark band carries the beats.
- "V2" everywhere.
- Text-led feature layout with no empty frame.
- Condensed Folio name; the house stripe appears only in house context.

**Approved.** Nit: drop "Open a piece to turn it in 3D" until the viewer exists.
