# URBAN HERITAGE: the flagship live demo (FDS brief §21)

Owner: `atelier-product` · 13–14 Dec 2026 · Decision D-023 · Status: **rehearsed on 14 Dec on a production build,
desktop 1440 and phone 390: works end to end in real state.** Measured times are at the end.

**It proves** that ATELIER 3D creates garments; it is not a model viewer. One designer specifies a contemporary Uzbek
jacket and gets a real 3D garment from that specification. She changes it in the studio, saves and compares
versions, and asks an art director for a review. Everything on screen is real application state. No pre-existing
garment stands in for the one being created, and no contribution is simulated.

## Cast

| Window | Who | Seeded persona |
|---|---|---|
| A | Designer | **Nilufar Ergasheva** (`/signin` → Enter as Nilufar) |
| B | Art director | **Akmal Yunusov**, TOLA (Enter as Akmal) |

## Before the demo (real actions through the UI, 10 minutes before)

1. **Project.** A: Create → **New project** → "URBAN HERITAGE — contemporary Uzbek fashion" (private).
2. **Reviewer.** A: the project's Team → **Invite** → Akmal Yunusov (the role defaults to Art director). B: Projects →
   the invitation → **Accept**.
3. **Uzbek textile.** The fabric library has **Adras · Madder & saffron** and **Adras · Indigo night** (codex-assets'
   procedural ikat).
4. Open a fresh tab on `/` in window A, and leave window B on Projects.

## The garment (exact `GarmentSpec`)

```json
{ "v": 1, "type": "jacket",
  "body": { "length": 68, "ease": 32, "flare": 0, "shoulderDrop": 8 },
  "neckline": "stand",
  "sleeve": { "length": 62, "width": 18, "cuff": "band" },
  "closure": "zip", "hem": "straight",
  "pockets": { "chest": "none", "hip": "welt" },
  "panels": { "yoke": true, "side": true, "sleeveStripe": true, "edgeTrim": false } }
```

Named stops: Fit **Oversized** (32), Shoulder **Dropped** (8), Length **Hip** (68), Flare **Straight** (0), Sleeve
**Long** (62) and **Wide** (18). Checked against `src/contracts/garment.ts`:
- `garmentIssues` returns no issues;
- `normalizeGarmentSpec` leaves the spec unchanged;
- the generated regions are body, yoke, side panels, sleeves, sleeve stripes, cuffs, collar, placket, pockets, lining
  and hardware (11).
V2 (length 80) is also issue-free, with the same regions.

## Fabrics by region

| Region | Fabric | Colour | Why |
|---|---|---|---|
| Body, collar, cuffs, placket, pockets | Light indigo denim (`denim`) | Indigo `#253455` | Dark denim: the contemporary base |
| Yoke, side panels | **Adras · Madder & saffron** (`adras-madder-saffron`) | its own colours | Uzbek ikat on the construction panels |
| Sleeve stripes | Crêpe satin | Ochre `#c08a2e` | A saffron stripe that echoes adras colours |
| Lining | Crêpe satin | Burgundy `#6e1f2b` | Pomegranate lining |
| Zip and buttons (hardware) | Original | Original | |

## The 16 steps

| # | Who | Click | What the audience sees (real state) |
|---|---|---|---|
| 1 | A | **Create** (header; on a phone, the centre of the bottom bar) | The Create menu: Create a design · Use a template · Import 3D · New project |
| 2 | A | **Create a design** | The design flow opens on garment types. "No 3D model needed." |
| 3 | A | **Jacket** | The jacket preset: front and back flats, plus the live 3D |
| 4 | A | Fit → **Oversized**; Shoulder drop → **Dropped**; Body length → **Hip** | The flats and the 3D widen and drop at the shoulder. Each value reads in cm |
| 5 | A | Neckline: tap **Hood** (the hood appears), then **Stand collar** | The collar changes in 2D and 3D. Optional: point at **Lapels**, disabled with "Lapels need buttons or an open front, not a zip." |
| 6 | A | Sleeve **Long** + **Wide**, cuff **Band cuff**; panels **Yoke**, **Side panels**, **Sleeve stripes** on | Each panel appears as its own region on the flat and in 3D |
| 7 | A | Materials: Body → Light indigo denim, Indigo; Sleeve stripes → Crêpe satin, Ochre; Lining → Crêpe satin, Burgundy | Dark denim with a saffron stripe, live |
| 8 | A | Yoke and Side panels → **Adras · Madder & saffron** | The ikat sits on the construction panels only |
| 9 | A | **Create the 3D piece**: name "Urban Heritage jacket", project **URBAN HERITAGE** | The phases, then Studio opens on **V1** |
| 10 | A | Studio, parts list | 11 named parts: Body, Yoke, Side panels, Sleeves, Sleeve stripes, Cuffs, Collar, Placket, Pockets, Lining, Zip and buttons. **Saved as V1** |
| 11 | A | Drag to rotate, then the camera menu (Standard views) → **Back**; select **Yoke** | **The adras ikat across the yoke.** The front three-quarter view shows only a red edge, so always turn to the back. The inspector reads "Adras · Madder & saffron · This fabric has its own colours." |
| 12 | A | **Edit design** → Body length **Hip → Thigh** (68 → 80) → **Apply to the 3D garment** | The garment regenerates longer, and every region keeps its fabric (carried by region name) |
| 13 | A | **Save version** (the note is prefilled: "Body length: 68 cm → 80 cm") | **Saved as V2** |
| 14 | A | Versions: select V1 and V2 → **Compare** | Side by side, with the change list "Body length: 68 cm → 80 cm" |
| 15 | A → B | **Request review** (Akmal is already ticked as the only reviewer) → send. B: Projects → the request | "Review requested for V2" |
| 16 | A | The project page **URBAN HERITAGE** | Credits: Nilufar (Designer), V1 "Started in Create a design", V2 "Body length…". Activity: created, saved V2, requested review |

**Say at step 16:** "This is the contribution, recorded. It becomes verified work on her portfolio only when Akmal
approves it."
- **If Akmal approves live:** in window B he writes a one-line summary first (Approve without one asks for it), then
  clicks Approve. Nilufar's portfolio gains a verified item quoting his words, with Silhouette design and Colour
  direction. Rehearsal: 2 → 3 items.
- **Otherwise:** stop here, and don't claim it.

**Say once, at step 9:** "We generate the garment from her decisions: parametric, one base size, design
measurements. It is not AI generating a mesh, and it is not a production pattern."

## Fallbacks

- **3D fails on the stage machine:** reload Studio once. The flats, the spec and the parts list still tell the story.
- **On a phone:** every step works. Compare is in Versions → **Compare versions** → pick two (added by uiws after the
  rehearsal).
- **No time for the invite:** in step 9, save into TOLA's **Concrete & Clay** project, where Akmal already reviews.

## Measured on 14 Dec (production build, desktop / phone, in seconds)

These are system response times; the presenter's talking time comes on top.

| Step | Desktop | Phone |
|---|---|---|
| Create → garment types | 0.8 | 0.8 |
| Jacket → design | 0.1 | 0.1 |
| **Create 3D garment → Studio on V1** | **3.6** | **3.5** |
| Studio load | 1.0 | 1.2 |
| **Apply a design change (regenerate)** | **0.2** | **0.4** |
| Save V2 | 1.0 | 0.9 |
| Compare open | 0.3 | n/a (compare came to the phone after the rehearsal) |
| Request review | 1.2 | 1.7 |
| Approve | 0.9 | |

Pre-stage: new project 2.5 s, Akmal accepts 2.3 s. No page errors, and no sideways scrolling on any phone screen.
