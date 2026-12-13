# Product landscape — where ATELIER 3D sits

Owner: `atelier-product` · Researched 2026-12-13 with web search.

Every claim links to its source. Vendor pages are marked *(vendor)*: they describe what the vendor says, not
independently tested behaviour. Unverified gaps are marked **unverified**. No numbers appear unless the cited page
states them. The companion document `product-workflows.md` covers how fashion teams work and the terminology.

---

## 1. The map in one table

| Category | Players looked at | What they do well | What they do not do (our opening) |
|---|---|---|---|
| 3D garment CAD | CLO 3D, Browzwear VStitcher / Lotta, Style3D, (Marvelous Designer, Optitex: not studied in this pass) | Pattern-based simulation, fit on avatars, rendering. All export **glTF 2.0**, so GLB is the interop format we accept | Professional identity, portable evidence, open briefs between houses and new talent |
| 3D collaboration clouds | CLO-SET, Browzwear Stylezone, Style3D Cloud | Browser review: comments, visual annotations, colourway/material edits without the CAD, line sheets, style status | Immutable attributed history, criteria-scored sign-off, evidence that belongs to the contributor after the project ends |
| Digital materials | Vizoo (xTex, U3M), Swatchbook (now CLO), Frontier.cool | Fabric digitisation, fabric libraries, physics data | Not our job. We consume a curated PBR library; U3M import is a later bridge |
| PLM | Centric (3D Connect, Sample Review apps), Lectra, Backbone | Line plans, BOMs, tech packs, sample tracking, approvals inside one company | Cross-company creative development with emerging talent; anything about the individual's career |
| Portfolio & credits | Behance, The Dots, models.com credits database | Showing work; crediting collaborators by role | **Verification.** Credits are asserted by the uploader; nobody records *what* each person changed or *who* approved it |
| Credentials | Open Badges 3.0, W3C VC 2.0, Credly | Portable, signed, machine-verifiable claims | The evidence of creative work itself; badges certify issuers' programmes |
| Education → industry | UAL/LCF live briefs, CLO academic licences, Tashkent International Fashion Academy (new) | Credible brand-set briefs inside curricula | Portability: the proof stays inside the school's walls |

**Positioning that follows from the map.** Browser-based 3D review on its own is *not* a differentiator — the CAD vendors
already ship it (§2). ATELIER 3D's defensible core is the **chain of custody for creative work**: an attributable,
tamper-evident version → a criteria-scored decision by a credible reviewer → evidence that the contributor carries to
the next house. The 3D atelier is the place where that evidence is produced, not the product's whole value.

---

## 2. 3D fashion tools and their collaboration layers

**CLO 3D / CLO-SET (CLO Virtual Fashion)**
- CLO-SET lists comments and attachments for team members, a configurator to edit 3D garment materials, an
  auto-generated line sheet with a list view "for a comprehensive review and decision making", "a room for reviewing &
  making decisions of multiple Styles at once", an embed viewer and cloud rendering
  ([CLO-SET features](https://landing.clo-set.com/features), *vendor*).
- No formal approval gates or version history were found for CLO-SET — **unverified gap**, not a confirmed absence.
- Export: glTF 2.0 (GLTF/GLB) with a *Colorway* option and metres as default unit; OBJ; FBX
  ([CLO glTF help](https://support.clo3d.com/hc/en-us/articles/360051525034-glTF-2-0-GLTF-GLB-File),
  [CLO FBX help](https://support.clo3d.com/hc/en-us/articles/115000526908-3D-File-FBX-Import-Export)). Users report
  texture orientation/scale/transparency issues in glTF export (same page, comments). Sketchfab's recommended CLO
  glTF settings include "Unified UV Coordinates" and 4096 px textures ([Sketchfab: CLO](https://help.sketchfab.com/en/articles/16152834-clo)).
- CLO acquired Swatchbook (digital fabric library) in July 2025 ([CB Insights: Swatchbook](https://www.cbinsights.com/investor/swatchbook)).
- Academic licences go through CLO's business team, not self-serve ([CLO academic](https://www.clo3d.com/solution/academic),
  [CLO support](https://support.clo3d.com/hc/en-us/articles/115012642547)).

**Browzwear (VStitcher, Lotta, Stylezone)**
- Stylezone comments (VStitcher 4.8+) and visual annotations in the style view
  ([Browzwear help: collaboration](https://help.browzwear.com/en/collections/17211859-collaboration), *vendor*).
- "Let designers tweak colorways, trims, and textures in the cloud without changing patterns, reducing the time from
  alteration to approval"; style status changes and comments ([Stylezone](https://browzwear.com/products/stylezone),
  [Stylezone workflow](https://browzwear.com/stylezone-collaborative-workflow/), *vendor*).
- Stylezone 6.12 (31 Dec 2025) opens a Stylezone garment in VStitcher in one click
  ([release note](https://help.browzwear.com/en/articles/13239603-stylezone-december-31st-2025)).
- VStitcher and Lotta export glTF 2.0 ([Browzwear help](https://help.browzwear.com/hc/en-us/articles/4921363085081)).
  Lotta is positioned around validated blocks ([upload from VStitcher/Lotta](https://help.browzwear.com/en/articles/13065779-uploading-styles-with-vstitcher-or-lotta)).

**Style3D Cloud** — vendor blog claims real-time multi-user editing, cloud rendering and version control
([Style3D Cloud](https://www.style3d.com/products/cloud), [blog](https://www.style3d.com/blog/how-does-style3d-cloud-enable-real-time-3d-fashion-design-collaboration/), *vendor*).
No approval/sign-off feature confirmed — **unverified**.

**What this means for us**
1. Accept GLB/glTF from these tools and keep the original blob (provenance) — the format every one of them exports.
2. Our 3D editing scope (fabric, colour, finish, pattern scale, styling, presentation per part) is the same scope the
   vendors expose to non-CAD roles in the browser. That is the right scope — and it is not unique. Do not pitch it as unique.
3. What none of the vendor pages describe: hash-chained, attributed versions; review decisions scored against a brief's
   weighted criteria; evidence that survives the project and travels with the person.

---

## 3. Digital materials and formats

- **U3M** — open-source format announced by Browzwear and Vizoo in October 2018 to move digital fabrics between tools
  ([Browzwear: about U3M](https://browzwear.com/about-u3m),
  [just-style](https://www.just-style.com/news/browzwear-and-vizoo-standardise-digital-materials/)). One file holds
  physics data (from Browzwear's Fabric Analyzer) and texture maps; export is a zipped `.u3ma`
  ([Browzwear help: U3M](https://help.browzwear.com/en/articles/13065606-u3m)). U3M 1.1 adds raw measurement data
  (stretch, bend, thickness) ([PRWeb](https://www.prweb.com/releases/vizoo-announces-the-release-of-u3m-version-1-1-with-fabric-raw-measurement-data-to-support-the-standardization-of-digital-materials-826283487.html)).
  CLO announced a plug-in connecting Vizoo's U3M with CLO on 10 March 2026 ([CLO newsroom](https://clo3d.com/en/resources/notices/1361)).
- **Frontier.cool** — AI tool to digitise physical fabric characteristics into a library usable in other CAD apps
  ([CB Insights](https://www.cbinsights.com/company/frontier-5)). Not to be confused with Esmetex's Frontier fabric
  database ([Textile World](https://www.textileworld.com/textile-world/knitting-apparel/2019/04/esmetex-launches-game-changing-frontier-digital-platform-for-fabrics/)).
- **AxF (X-Rite)** — not covered by the sources found in this pass. **Not researched.**

**Implication.** Our `FabricMaterial` is an honest *visual* approximation (PBR maps, tile size, finish defaults) — no
physics. Later bridge (P2): import a mill's U3M into the project fabric library (maps → our material; physics kept as
metadata, never simulated or claimed).

---

## 4. PLM — what brands already run internally

- Centric 3D Connect integrates "all leading 3D apparel design and development CAD solutions including Browzwear,
  SOLIDWORKS, Optitex and CLO 3D" ([Centric 3D](https://www.centricsoftware.com/3d), *vendor*); partnerships began 2019
  ([press release](https://www.centricsoftware.com/press-releases/centric-software-plm-inks-partnerships-with-clo-browzwear-and-efi-optitex)).
- Centric's 3D Sample Review app: review digital samples in virtual fit scenarios, comment and receive amended digital
  samples in PLM; the physical Sample Review app captures photos and comments live in sample-review sessions
  ([Centric sample review](https://www.centricsoftware.com/id/sample-review), *vendor*).
- Line review in practice: a retailer's vendor guide describes a leadership review "silhouette and color merch alignment";
  after the line buy meeting product management communicates every style's status **"cancelled/adopted" within 48 hrs**
  ([Kohl's ASHO](https://link.kohls.com/content/dam/klink/pdfs/Adopted_Style_Handoff_Process_ASHO_Footwear.pdf),
  [Kohl's meetings guide](https://link.kohls.com/content/dam/klink/pdfs/Factory%20Direct%20Vendor%20Guide%20to%20Meetings.pdf)).
  Our verb **Adopt** is industry vocabulary, not a GitHub translation.

**Implication.** ATELIER is not a PLM and should not try to be. It sits *before and around* PLM: cross-company creative
development, sign-off and talent. The useful bridge is a hand-off: an approved version exported as a materials list
(part → fabric, colour, finish) with previews — what a factory or a PLM needs to start (P1 idea, see product.md).

---

## 5. Portfolios and credits — fashion already runs on credits, unverified

- **Behance**: *co-owners* get full control and the project appears on their profile after they accept; *credits* are
  display-only — "the credited person's profile does not gain the project"
  ([Behance help: co-owning and crediting](https://help.behance.net/hc/en-us/articles/204483494-Guide-Co-owning-And-Crediting)).
- **The Dots**: members list projects and tag collaborators (editors, photographers, stylists…); profiles show
  "Projects credited in" ([TechRound profile](https://techround.co.uk/startups/startup-profile-the-dots/),
  [example profile](https://the-dots.com/users/luke-lasenby-85671)). How credits are confirmed was not found — **unverified**.
- **models.com** runs a collaborative credits database: agencies and individuals upload editorials/campaigns and tag
  photographer, stylist, hair, make-up, casting; staff build pages from career accomplishments; there are rules for
  false credits ([models.com help](https://help.models.com/article/13/how-does-the-database-work)).

**Implication.** The fashion industry already reads careers through **role-based credits** (the editorial masthead).
What is missing everywhere is the link between a credit and (a) the exact change that person made and (b) a named,
credible person who approved it. Our credits are generated from the version's deterministic diff and our evidence from
the sign-off — that is the wedge.

---

## 6. Credentials — the export format for our evidence (later)

- The W3C Verifiable Credentials 2.0 family became W3C Recommendations in 2025
  ([W3C news](https://www.w3.org/news/2025/the-verifiable-credentials-2-0-family-of-specifications-is-now-a-w3c-recommendation)).
- Open Badges 3.0 (1EdTech) restructures badges as Verifiable Credentials: an *Achievement* and an
  *AchievementCredential*, digitally signed by the issuer ([OB 3.0 implementation guide](https://www.imsglobal.org/spec/ob/v3p0/impl),
  [conformance](https://standards.1edtech.org/open-badges/specifications/standards/v3p0/cert)).
- Credly (Pearson) issues badges with skills/criteria metadata, based on Open Badges; Pearson reports its
  100 millionth credential ([Pearson news](https://plc.pearson.com/en-GB/news-and-insights/news/100-million-digital-credentials-issued-through-credly-pearson-fosters-future),
  [Credly OB 3.0](https://info.credly.com/product/open-badge-3.0), *vendor*).

**Implication (P2, design for it now).** Each evidence row should map 1:1 onto an OB 3.0 AchievementCredential:
issuer = the house/education provider of the verifier · achievement = "Approved <role> contribution on <brief>" with
criteria = the brief's weighted criteria · evidence = link to the version and decision · result = criteria scores.
Nothing to build for the MVP; it confirms our evidence schema is standard-shaped.

---

## 7. Education → industry, and the Uzbekistan moment

- London College of Fashion runs live, brand-set briefs inside courses (Justin Alexander bridalwear, Russell & Bromley,
  NEXT AW25 menswear tailoring with live stock data, FARAH, M&S) ([LCF × Justin Alexander](https://www.arts.ac.uk/knowledge-exchange/stories/lcf-x-justin-alexander-reimagine-the-future-of-bridalwear),
  [LCF × NEXT](https://www.arts.ac.uk/colleges/london-college-of-fashion/stories/ba-hons-fashion-buying-and-merchandising-x-next),
  [LCF × FARAH](https://www.arts.ac.uk/colleges/london-college-of-fashion/stories/ba-fashion-design-and-development-students-collaborate-with-farah-on-live-industry-project)).
  The format works — but the proof lives in the school's story, not in the student's portable record.
- **Uzbekistan:** a presidential resolution signed 16 October 2026 establishes the **Tashkent International Fashion
  Academy**, based on a joint programme of the Tashkent Institute of Textile and Light Industry and the Académie
  Internationale de Coupe de Paris; it introduces **dual education** for the textile, garment, knitwear, leather and
  footwear industries from the 2027/2028 academic year, to help local manufacturers develop their own brands and sell
  abroad ([Daryo](https://daryo.uz/en/2026/10/18/uzbekistan-to-establish-tashkent-international-fashion-academy/),
  [FashionUnited](https://fashionunited.com/education/schools/uzbekistan-to-set-up-tashkent-international-fashion-academy/2026102075277),
  [UzA](https://www.uza.uz/en/posts/tashkent-international-fashion-academy-to-be-established_924095)).
- The hackathon research deck frames the same need: shortage of qualified staff, need for own brands and higher value
  added (claims from the provided materials — see `docs/brief/hackathon-materials.md`).

**Implication — a pitch line we can defend.** Dual education means students learn *while working on real industry
work*. That work needs a record that a house, a mentor and the next employer can all trust. ATELIER 3D is that record:
mentor verification + house sign-offs in one portable, evidence-linked Folio. (Real institutions are named here as
context only; seed content uses fictional organisations.)

---

## 8. The employer side

- Burning Glass Institute × Harvard Business School, *Skills-Based Hiring: The Long Road from Pronouncements to
  Practice* (Feb 2024): among large firms that removed degree requirements, the change showed up in fewer than 1 in 700
  hires; successful adoption "involves more than simply stripping language from job postings"
  ([Burning Glass Institute](https://www.burningglassinstitute.org/research/skills-based-hiring-2024),
  [report PDF](https://www.burningglassinstitute.org/s/Skills-Based-Hiring-02122024-vF-srmp.pdf); secondary summaries
  disagree on the segment percentages, so we quote only the headline).
- Hackathon materials: "72% of employers struggle to find qualified candidates"; "courses … often give a certificate,
  not a skill" (claims from the provided deck, attributed there to PEC Skills Audit 2026 and others).

**Implication.** Employers do not lack the *wish* to hire on skills; they lack evidence they can trust and act on fast.
Our Talent view must show the evidence, the verifier and the criteria scores in one glance — and AI must cite it.

---

## 9. Reading list not covered in this pass

AxF, Marvelous Designer and Optitex specifics, Lectra/Backbone product pages, Contra and fashion job boards — not
researched (time-boxed to the hackathon day). Nothing above depends on them.
