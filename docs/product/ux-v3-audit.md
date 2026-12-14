# UX v3: first-time user audit (before)

Owner: `atelier-product` · 13 Dec 2026, ~20:40 · Brief §04, §05, §16, §17 · Decision D-022

**How:** a new account ("Test Designer", fashion designer) on my own production build (`.next-atelier-product`, port
3012, data dir `.data/atelier-product-ux-*`, seeded with the catalog story). Real Chrome with WebGL, desktop 1440×900
and phone 390×844. Every write went to that scratch data only. Screenshots are in `.sessions/shots/atelier-product/ux-v3/`
(`d*` = desktop, `m*` = phone). This is the state **before** the UX v3 changes land.

## The 16-step journey (brief §17), as a new user

| # | Step | Result | Where it breaks |
|---|---|---|---|
| 1 | Open ATELIER 3D | ✓ | |
| 2 | Understand the product | ◐ | Hero "MAKE IT. PROVE IT." is clear. The only action is "Enter Studio" (four wordings across the page: Enter Studio, Open Studio, ENTER STUDIO, Open in Studio). |
| 3 | Start creating a garment | ✗ | No "create a garment" anywhere. Path: Studio → New project (dialog) → project → New piece (dialog). |
| 4 | Select the garment type | ◐ | Inside the New piece dialog: three library thumbnails. |
| 5 | Configure garment details | ✗ | Nothing to configure before creating (the lead's `/create` builder). |
| 6 | Materials and colours | ◐ | Only after creation, in Studio. |
| 7 | Create the 3D piece | ✓ | V1 is the base garment as is. |
| 8 | Open it in Studio | ✓ | Opens straight away (d07). |
| 9 | Interact | ✓ desktop / ✗ phone | The phone studio is view-only (m04). |
| 10 | Modify a property | ✓ | Collar → Wool bouclé (d08–d09). |
| 11 | Save | ✓ | A design note is required (d10). |
| 12 | Reopen after refresh | ✓ | V2 with the bouclé collar shows after reload, on the phone view too (m04). |
| 13 | New version | ✓ | V2. |
| 14 | Request professional review | **✗ dead end** | "Nobody in this project can sign off yet. Invite an art director or the brand." The project has no way to invite anyone (d12, d05). |
| 15 | Approve through an authorised account | blocked | Works in seeded projects only. |
| 16 | See the portfolio evidence | blocked | Profile: four empty states, one action ("Manage in Studio") (d14). |

## P0: breaks the journey

1. **No way to invite a reviewer to your own project (uiws, platform).** The project's Team section lists the owner
   and nothing else: 0 invite buttons or links on the page. The review dialog says to invite an art director but
   links nowhere. The API exists: `POST /api/projects/[projectId]/invitations`, and invitations already arrive in
   Studio ("{name} invites you to the project"). The fix: **Invite** in Team (find a person by name or handle with
   `/api/users/search`, pick a role, send). The review dialog's empty reviewer list links to it ("Invite an art
   director"). Without this, steps 14–16 are impossible for any self-started project.
2. **Phones cannot edit, save or request review (uiws, known).** The phone studio says "The atelier is built for larger
   screens (1024 px and wider)" (m04). It is being replaced by the mobile studio (D-022 §4).
3. **Creating a garment is 3 levels and 2 dialogs deep (lead, known), and the piece dialog files it wrongly (uiws).**
   - In New piece, **Category does not follow the garment**: I picked the shirt and Category stayed "Dress", so the
     piece was saved as a dress. In `/create`, the category comes from the garment type.
   - The project page's New piece should open `/create` for that project, which gives one entry point (D-022 §1).
   - New project asks for 8 role checkboxes (d04): an extra decision before anything exists. Default to the user's
     primary role, and edit roles later in Team.

## P1: friction, unclear next action

4. **Colour is not one tap away (uiws).** A selected part says "Colour comes from the garment's own texture", with a
   small **Tint** button (d08). A first-time user does not read "Tint" as "change colour". Show a swatch rail at once,
   with "Original" as the first swatch and the brief palette first when there is one.
5. **"As authored" appears 7 times on the first studio screen** (every part, the fabric tile, the finish hints). Use
   **Original** (ru «Оригинал», uz «Asl holi»). Added to the glossary.
6. **A design note is required to save (lead's call, uiws).** "Add a design note to save" blocks the first save,
   although the dialog already lists what changed ("Collar · Fabric As authored → Wool bouclé"). Recommendation:
   make the note optional and prefilled with the change summary. The review request keeps its own message.
7. **V1 has no preview (lead for `/create`, uiws).** The first version shows a hanger placeholder in the timeline and
   project cards, because previews are captured only by Save. The builder already renders the piece, so it can
   capture V1's previews.
8. **A self-started project shows four sections that don't apply (uiws)** (d05):
   - Plan says "Plans come from the brief's AI Project Architect draft once the brand approves it", and there is no
     brief.
   - Mentor verification is empty.
   - Sign-off is empty.
   - Credits says "No credited versions yet".
   Hide Plan and Mentor when there is no brief or mentor. Fold empty Reviews and Credits into one line with the next
   action.
9. **Empty states without the action (uiws, uipub).**
   - Project: "No pieces yet. Start a piece from the library or import a garment file." The button sits far
     top-right.
   - Studio home: "You are not part of a project yet." offers only "Find a brief to work on".
   - Profile (own): four empty states and only "Manage in Studio".
   Each should carry its one next action, **Create a garment** (`/create`), or "Request a review" once a version
   exists.
10. **Studio home (uipub)** (d03, m02):
    - The h1 is the user's name, next to a lone "Overview" tab.
    - Three equal buttons: Find a brief · View your Folio · New project.
    - A "Publish to your Folio" section with two paragraphs of IP rules is shown to someone with nothing to publish.
    Fix: h1 "Projects", primary action Create, and hide "Add to portfolio" until something is approved.
11. **Studio first screen (uiws, in progress):**
    - The top bar holds "The Line ▾", "Up to date with V1", a "Designer" roles button, keyboard, AI, share and two
      actions.
    - The toolbar has 11 icons without labels.
    - Before a part is selected, the inspector shows scene, exposure, background, dress form and camera (light
      controls first).
    - Fix: lead with "Select a part to change its fabric and colour" and the parts. Move the light and stage controls
      behind More.
12. **Save dialog copy (uiws).** "Save V2 · The Line" and "Front, back and three-quarter views are captured from the
    viewport at a fixed framing, so versions line up in comparisons." should become "Save V2" and "We save front,
    back and three-quarter pictures so versions line up."
13. **New piece dialog (and `/create`).** The placeholder "e.g. Wrap coat" suggests a garment the library cannot make.
    The licence lines under the thumbnails are truncated ("CC-BY-4.0 · DineshThenn…"). Keep attribution on
    `/credits`, or in a tooltip.

## Phone (390 px)

- **No horizontal overflow** on any page walked: landing, Studio home, project, studio, profile, Discover, brief (0 px).
- The header collapses to **Menu**, which shows "01 Discover 02 Briefs 03 Houses 04 Studio", languages, "Your Folio"
  and "Sign out". There is no Create. The bottom bar (D-022 §3) replaces this.
- The Studio home's three buttons wrap into two rows (m02). The Publish section fills a screen with rules.
- The studio is view-only (P0-2).

## Copy

Terminology is covered by `docs/product/glossary.md` (signed off) and `docs/product/ux-v3-copy.md` (key by key, per
owner). Additions from this audit: **Original** for "As authored" (5), and the save-dialog lines (12).

## Works well (keep)

- Sign-up is short (name, handle, email, password, role) and lands on a working home.
- The 3D studio opens the real garment within seconds. Selecting a part outlines it on the garment.
- The fabric change applied at once and saved as V2. The phone view after reload shows the bouclé collar.
- Share offers "Copy link to this piece" and "Export GLB (for CLO 3D, Blender, Browzwear)".
- A brief page has one clear action: "Start a project for this brief".
