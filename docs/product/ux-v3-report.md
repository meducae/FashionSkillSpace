# UX v3: final report for the founder (brief §21)

Owner: `atelier-product`, kept current as owners report; the lead edits it into the final message.
Status: **draft, 13 Dec ~21:30.** Lines marked *pending* wait for an owner's report or for the final re-run of the
16 steps. Nothing below is described as finished unless it was checked in a running build.

## 1. UX problems we found

From the first-time-user audit (`docs/product/ux-v3-audit.md`: new account, production build, 1440 and 390 px):

- **No way to create a garment.** The configure-then-create flow never existed as one flow; git history has no
  deleted builder. Creating a piece took Studio → New project (dialog) → project → New piece (dialog) → Studio, with
  nothing to configure before V1.
- **No way to get a review on your own project.** A project could not invite anyone, so "Request review" always
  ended at "Nobody in this project can sign off yet".
- **Phones could only look.** The phone studio was view-only ("built for larger screens").
- **Engineering words in the interface:**
  - "The Line", "line head", "Adopt into the line", "sign-off";
  - "atelier" as a page name, "Folio";
  - "As authored" (7 times on the first studio screen), "Roughness", "Metalness", "Exposure", "UVs", "garment file".
- **Smaller defects and friction:**
  - New piece saved a shirt as a "Dress": Category did not follow the garment.
  - New project asked for 8 role checkboxes before anything existed.
  - Colour sat behind a "Tint" button.
  - Saving required a design note.
  - V1 had no preview.
  - A project without a brief showed Plan and Mentor sections that could not apply.
  - Empty states gave no next action.
- *pending:* uiws (studio) and uipub (navigation, public pages) findings.

## 2. What we recovered

The pieces of the old flow existed but were disconnected. The garment builder is composed from them rather than
rebuilt:
- New piece's library garments and its `createDesign` call;
- the studio's per-part fabric and colour styling;
- the landing's "Change the cloth" fabric preview.
Nothing was rebuilt from scratch. *pending:* any further recovered items from uiws and uipub.

## 3. Where garment creation lives now

**`/create`, the garment builder.** It is reached from:
- the **Create** button in the header (the centre of the phone's bottom bar): Garment · Project · Brief;
- the Projects home;
- Discover;
- the landing page;
- a brief's page, which opens with the house's palette (`/create?brief=…`);
- a project's New piece, which opens for that project (`/create?project=…`).
Uploading your own 3D garment (GLB from CLO 3D, Marvelous Designer or Blender) stays on the project's New piece
dialog.

## 4. What the 3D creation actually does

- It applies **library fabrics and colours** to the parts of one of three ATELIER 3D **base garments**: Checked
  button-down shirt (5 parts), Wide-leg denim trousers (2) and Wrap-front midi dress (2). Accessories are optional.
- The live preview is the real 3D engine, with local state; nothing is saved until you create.
- **Create the 3D piece:**
  1. Sign in if needed. The garment waits in the tab, and sign-up returns you to it.
  2. Choose or create the project.
  3. `createDesign` runs with the configured state, validated against the garment's parts and the fabric library.
- **V1 is exactly what you built**, with your credit ("Started in the garment builder") and front, back and
  three-quarter previews. Studio then opens on that piece.
- **What a first-time user would otherwise trip on** (product review, fixed by the lead, checked on :3006):
  - Styling Body also styles the shirt's front panel and button detail, unless those were styled on their own.
  - A colour on a printed original part first switches it to plain Stretch poplin, and says "Plain poplin, so the
    colour shows."
  - With accessories, the preview and the studio open on a three-quarter view of the whole look.
  - An empty name falls back to the garment type.
  - Started from an open brief (`/create?brief=…`), the new project is created on that brief.
- It does **not** generate or change geometry. Silhouette, fit, sleeve and length are fixed in the base garments, so
  the interface never offers them. The builder says so: "Built on an ATELIER 3D base garment: your fabrics and
  colours applied."

Verified on a production build, desktop: V1 had body = Wool bouclé, collar = Terracotta (#a5533b), buttons = Ochre
(#c08a2e) and the tote bag. Category was "shirt", there were 3 previews, and Studio opened 4.6 s after the click.

## 5. The new journey

1. Open ATELIER 3D. The landing explains the product, and **Create** is in the header.
2. Create → **Garment**. Choose a base garment, then style each part: fabric, colour (the brief's palette first when
   started from a brief), accessories.
3. **Create the 3D piece.** Sign in or join on the way; the garment waits. A project is created or chosen.
4. **Studio** opens on V1. Rotate, select a part, change fabric or colour, **Save version**. The note is optional and
   prefilled with what changed.
5. **Invite** an art director to the project, then **Request review**. *pending:* InviteDialog (platform) mounted by
   uiws.
6. The art director **approves** against the brief's criteria. The approval becomes **verified work** on the
   designer's portfolio.
7. **Add to portfolio** shows the piece itself on the Profile.

## 6. What changed in Studio

Done and seen in a production build:
- Fashion words: Main design, Saved as V{n}, Request review, Original, 3D garment, Light, and the Workroom / Photo
  studio scenes.
- A shorter toolbar with a "More" menu.
*pending:* uiws's report on:
- basic and advanced tools (finish, sheen, print placement, light, camera and 3D garment under More);
- the colour swatch rail;
- the optional save note;
- the Invite entry points.

## 7. What changed on phones

- The garment builder works at 390 px: choose, style, sign up and create (en and uz checked). No sideways scrolling
  at any stage at 390 (en, ru) or 320 (uz).
- Phones get a real studio: *pending* uiws (bottom sheets for parts, colour and fabric, AI, versions and notes; save
  version, request review and notes; 3D-garment replacement stays desktop-only and says so).
- Navigation: uipub reports it applied (bottom bar Discover · Projects · Create · Profile, with safe-area insets;
  houses get Discover · Briefs · Create · Talent · Profile). Short bar labels where a 320 px slot truncates (uz
  «Kashf»). *To verify in the re-run.*
- Copy: uipub applied all 34 public-page rows of the glossary list. "Create a garment" entry points are on the landing,
  Discover, Projects, empty portfolios and briefs. New project asks for one role, with "Add more roles" behind it.
  *To verify in the re-run.*

## 8. Workflows verified

| Workflow | Desktop | Phone | Evidence |
|---|---|---|---|
| Builder → sign-up → create → Studio on V1 | ✓ | ✓ create | c07–c12; V1 state checked through the API |
| 16-step journey (brief §17) | *pending re-run* | *pending re-run* | product and QA after nav + mobile studio land |
| QA before/after at 320–1920 | *pending* | *pending* | atelier-qa |

## 9. Still incomplete

- *In progress:*
  - inviting people to a project (needed for review on your own project);
  - the phone studio;
  - the new navigation.
- *Builder, sent to the lead:* at 320 px in ru and uz, the save step's Back button sits partly off-screen to the left.
  The 11 earlier review items are fixed (linked parts, plain poplin, stepper, framing, upload link, wording, names).
- *By design:* no geometry editing. Uploading your own 3D garment stays in a project.

## 10. Routes to test by hand

*Final list after the re-run.* Today:
- `/create`: the builder (try `/create?brief=b-archive-tailoring` for a house palette);
- `/studio`: Projects home;
- `/projects/<id>`: a project;
- `/projects/<id>/atelier/<pieceId>`: Studio;
- `/u/<handle>`: Profile and portfolio;
- `/discover`, `/briefs/<id>`: Discover and briefs;
- `/signin`, `/signup`.
