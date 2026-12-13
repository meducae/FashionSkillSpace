/**
 * Seeded briefs, written by each house in its own language (TOLA and Halde Mørk in English for international
 * reach; Chinor Knit in Russian for its 2025 B2B-era brief and in Uzbek for its own-label launch).
 * Every brief is complete per the founder brief §04: identity, direction, audience, requirements, deliverables,
 * timeline, required roles, weighted criteria (sum 100), compensation and IP terms.
 * The TOLA plan is written and approved by TOLA's founder: it is NOT AI output (aiPlanRunId stays null).
 * OWNER: atelier-product.
 */
import type { ProjectPlan } from "@/contracts/ai";
import type { Criterion } from "@/contracts/domain";
import { H } from "./houses";
import { P } from "./people";
import { COLOUR } from "./state";
import type { SeedBrief } from "./types";

/* ------------------------------------------------------------------ */
/* TOLA — Tashkent Modernism (the main demo brief)                     */
/* ------------------------------------------------------------------ */

const TM_CRITERIA: Criterion[] = [
  {
    id: "c-tm-brand",
    name: "Brand fit",
    description: "Reads as TOLA: restrained, architectural, made to be worn for years.",
    weight: 25,
  },
  {
    id: "c-tm-colour",
    name: "Colour and material story",
    description: "Palette and cloth carry Tashkent modernism (concrete, brick, mosaic) without pastiche.",
    weight: 25,
  },
  {
    id: "c-tm-capsule",
    name: "Capsule coherence",
    description: "The three looks read as one capsule from across a room.",
    weight: 20,
  },
  {
    id: "c-tm-wear",
    name: "Wearability",
    description: "Our customer could wear it to work through a Tashkent winter and on to dinner.",
    weight: 15,
  },
  {
    id: "c-tm-present",
    name: "Presentation",
    description: "Light, camera and styling show the cloth honestly.",
    weight: 15,
  },
];

const TM_PLAN: ProjectPlan = {
  title: "Tashkent Modernism — AW27 capsule plan",
  summary:
    "Three looks on TOLA's core blocks (shirt, trousers, dress), developed in colour and cloth over eight weeks, checked at a physical toile fitting, signed off by TOLA's art director and rendered for the AW27 lookbook.",
  roles: [
    {
      role: "designer",
      count: 1,
      responsibility: "Leads the colour and material story across the three looks, writes the design notes and requests sign-off.",
      why: "The brief is a colour-and-cloth development on existing blocks; those decisions belong to the designer.",
    },
    {
      role: "textile_specialist",
      count: 1,
      responsibility: "Builds the capsule's fabric board, sets scale and finish, and proposes a fabrication or colourway alternative per look.",
      why: "A winter capsule lives or dies by its cloth.",
    },
    {
      role: "3d_artist",
      count: 1,
      responsibility: "Places the three blocks on the dress form, checks scale and prepares the presentation set-up.",
      why: "Clean digital blocks keep every later decision honest.",
    },
    {
      role: "stylist",
      count: 1,
      responsibility: "Composes each look with accessories and proposes a styling alternative per look.",
      why: "The capsule is sold as looks, not single garments.",
    },
    {
      role: "photographer",
      count: 1,
      responsibility: "Sets light and camera for the lookbook renders: front, back and three-quarter.",
      why: "Presentation is 15% of the evaluation and the renders become the lookbook.",
    },
    {
      role: "model",
      count: 1,
      responsibility: "Wears the physical toiles at TOLA's atelier and records fit notes on the pieces.",
      why: "Fit cannot be judged on screen; someone has to wear the toile.",
    },
    {
      role: "art_director",
      count: 1,
      responsibility: "TOLA's art director reviews each look against the criteria and signs it off or asks for changes.",
      why: "Sign-off by the house keeps the capsule on brand and makes the work count as evidence.",
    },
  ],
  milestones: [
    {
      key: "m1",
      title: "Direction and fabric board",
      dueInDays: 10,
      deliverables: ["Palette mapped to the three looks", "Fabric board of six to eight library fabrics"],
    },
    {
      key: "m2",
      title: "Line versions of the three looks",
      dueInDays: 28,
      deliverables: ["A line version of the shirt, the trousers and the dress, each with a design note"],
    },
    {
      key: "m3",
      title: "Fittings and alternatives",
      dueInDays: 42,
      deliverables: ["Fit notes from the toile fitting resolved", "One colourway or fabrication alternative per look"],
    },
    {
      key: "m4",
      title: "Sign-off and lookbook",
      dueInDays: 56,
      deliverables: ["Three signed-off looks", "Front, back and three-quarter renders", "A 150-word capsule statement"],
    },
  ],
  tasks: [
    {
      key: "t1",
      title: "Map the palette to the looks",
      description: "Assign the brief's six colours to the body, collar and details of the shirt, trousers and dress; no more than two accents per look.",
      role: "designer",
      milestoneKey: "m1",
      dependsOn: [],
    },
    {
      key: "t2",
      title: "Build the fabric board",
      description: "Choose six to eight library fabrics: natural-fibre shells, one lining family, one surface for contrast. Say why each was chosen.",
      role: "textile_specialist",
      milestoneKey: "m1",
      dependsOn: [],
    },
    {
      key: "t3",
      title: "Prepare the blocks on the dress form",
      description: "Load TOLA's shirt, trousers and dress blocks, check their scale against the dress form and set the atelier environment.",
      role: "3d_artist",
      milestoneKey: "m1",
      dependsOn: [],
    },
    {
      key: "t4",
      title: "Shirt: line version",
      description: "First complete colour and cloth version of the shirt, with a design note.",
      role: "designer",
      milestoneKey: "m2",
      dependsOn: ["t1", "t2", "t3"],
    },
    {
      key: "t5",
      title: "Trousers: line version",
      description: "First complete colour and cloth version of the trousers, with a design note.",
      role: "textile_specialist",
      milestoneKey: "m2",
      dependsOn: ["t1", "t2", "t3"],
    },
    {
      key: "t6",
      title: "Dress: line version",
      description: "First complete colour and cloth version of the dress, with a design note.",
      role: "designer",
      milestoneKey: "m2",
      dependsOn: ["t1", "t2", "t3"],
    },
    {
      key: "t7",
      title: "Toile fitting at TOLA's atelier",
      description: "Wear the physical toiles of the three blocks and pin fit notes on the pieces in ATELIER. Fit is settled on the toile, not on screen.",
      role: "model",
      milestoneKey: "m3",
      dependsOn: ["t4", "t5", "t6"],
    },
    {
      key: "t8",
      title: "Fabrication and colourway alternatives",
      description: "One colourway or fabrication alternative per look, each with a note on what it changes for the customer.",
      role: "textile_specialist",
      milestoneKey: "m3",
      dependsOn: ["t4", "t5", "t6"],
    },
    {
      key: "t9",
      title: "Styling alternatives",
      description: "Compose each look with accessories; one styling alternative per look.",
      role: "stylist",
      milestoneKey: "m3",
      dependsOn: ["t4", "t5", "t6"],
    },
    {
      key: "t10",
      title: "Sign-off of each look",
      description: "Review each look against the brief's criteria with scores; approve it or ask for specific changes.",
      role: "art_director",
      milestoneKey: "m4",
      dependsOn: ["t7", "t8", "t9"],
    },
    {
      key: "t11",
      title: "Lookbook renders",
      description: "Front, back and three-quarter renders of each signed-off look.",
      role: "photographer",
      milestoneKey: "m4",
      dependsOn: ["t10"],
    },
    {
      key: "t12",
      title: "Capsule statement and submission",
      description: "Write 150 words on the capsule and submit the signed-off versions to TOLA.",
      role: "designer",
      milestoneKey: "m4",
      dependsOn: ["t10", "t11"],
    },
  ],
  evaluationCriteria: TM_CRITERIA.map((c) => ({ key: c.id, name: c.name, description: c.description, weight: c.weight })),
  deliverables: [
    "Three looks (shirt, trousers, dress) signed off by TOLA's art director",
    "One colourway or fabrication alternative per look",
    "Front, back and three-quarter renders of each signed-off look",
    "A 150-word capsule statement",
  ],
  risks: [
    "Fit problems found at the toile fitting need TOLA's pattern maker; 3D cannot settle fit.",
    "Library fabrics are visual approximations; production cloth is chosen from TOLA's mills after selection.",
    "The holiday break (30 December to 4 January) falls inside the fittings milestone.",
  ],
  questionsForBrand: [],
};

const tashkentModernism: SeedBrief = {
  key: "b-tashkent-modernism",
  houseKey: H.tola,
  createdByKey: P.dildora,
  language: "en",
  title: "Tashkent Modernism — AW27 capsule",
  summary:
    "Develop the colour and cloth of a three-look AW27 capsule on TOLA's core shirt, trousers and dress, taking the city's modernist architecture as the source.",
  creativeDirection:
    "After 1966 Tashkent rebuilt itself in concrete, brick and ceramic mosaic: sun-screens over facades, terracotta under the render, mosaic panels gone soft turquoise in the sun. We want that city as cloth, not printed on it. Keep TOLA's straight, layered cut and let colour and the surface of the fabric do the work. Concrete sand is the ground, brick terracotta the warmth, mosaic teal the one cool note; ochre and indigo only as accents. Texture should read from a metre away. Ornament should not appear at all.",
  targetAudience:
    "Women aged 25 to 40 in Tashkent, Almaty and Istanbul who work in offices and studios, buy a few pieces a season and keep them for years. Their clothes have to work through a Tashkent winter (layered on cold mornings, light by the afternoon) and still look considered at dinner.",
  identity: {
    palette: [COLOUR.concreteSand, COLOUR.brickTerracotta, COLOUR.mosaicTeal, COLOUR.ochre, COLOUR.indigoNight, COLOUR.chalk],
    paletteNames: ["Concrete sand", "Brick terracotta", "Mosaic teal", "Ochre", "Indigo night", "Chalk"],
    values: ["Made in Tashkent, from fibre to finish", "Fewer, better pieces", "Straight cuts, honest cloth"],
    voice: "Plain, precise and warm.",
    references: [
      "The concrete sun-screen facade of Hotel Uzbekistan",
      "Ceramic mosaic panels of 1970s Tashkent",
      "Brick and terracotta of the old city",
      "The chapan's straight, layered cut",
    ],
  },
  requirements: [
    "Work on TOLA's three core blocks in the project library: shirt, trousers and dress. No new silhouettes; this capsule is a colour and cloth development.",
    "Use only the brief's palette, with at most two accent colours per look.",
    "Shell fabrics in natural fibres (wool, cotton, silk, linen); linings in cotton or silk.",
    "Every version carries a design note that says why, not only what.",
    "Each look has at least one colourway or fabrication alternative.",
    "Fit notes from the physical toile fittings at TOLA's atelier are recorded on the pieces; fit is settled on the toile, not on screen.",
    "Present on the dress form in the atelier or studio environment.",
  ],
  deliverables: [
    "Three looks (shirt, trousers, dress) signed off by TOLA's art director",
    "One colourway or fabrication alternative per look",
    "Front, back and three-quarter renders of each signed-off look",
    "A 150-word capsule statement",
  ],
  timeline: {
    opensAt: "2026-11-16T10:00:00+05:00",
    submissionDeadline: "2027-01-20T18:00:00+05:00",
    reviewDate: "2027-01-30T12:00:00+05:00",
  },
  requiredRoles: [
    { role: "designer", count: 1 },
    { role: "textile_specialist", count: 1 },
    { role: "3d_artist", count: 1 },
    { role: "stylist", count: 1 },
    { role: "photographer", count: 1 },
    { role: "model", count: 1 },
  ],
  evaluationCriteria: TM_CRITERIA,
  compensation: {
    kind: "paid",
    detail:
      "The selected team shares a design fee of UZS 18,000,000. The capsule is produced in TOLA's Tashkent atelier with every member credited in the AW27 lookbook, and two members are offered paid three-month placements in TOLA's studio.",
  },
  ipTerms:
    "Teams keep authorship and are credited by role. On selection, TOLA licenses the selected designs exclusively for production for 24 months in exchange for the design fee. Work that is not selected remains the team's. Nothing from this brief may be published before TOLA's decision on 30 January 2027; after it, contributors may publish their approved versions to their Folio.",
  portfolioPolicy: "after_decision",
  status: "open",
  plan: TM_PLAN,
  planApprovedByKey: P.dildora,
  publishedAt: "2026-11-16T10:00:00+05:00",
  createdAt: "2026-11-10T15:00:00+05:00",
};

/* ------------------------------------------------------------------ */
/* TOLA — Courtyard Linen (closed, 2025)                               */
/* ------------------------------------------------------------------ */

const courtyardLinen: SeedBrief = {
  key: "b-courtyard-linen",
  houseKey: H.tola,
  createdByKey: P.dildora,
  language: "en",
  title: "Courtyard Linen — SS26 capsule",
  summary: "Two pieces in linen for a Tashkent summer: a shirt and a pair of trousers on TOLA's blocks.",
  creativeDirection:
    "Summer in a Tashkent courtyard: whitewashed walls, vine shade, clay underfoot. Linen that is allowed to crease. The colour should feel cooler than the air.",
  targetAudience: "Women and men aged 25 to 45 in Tashkent who spend July at 40 °C and still go to work.",
  identity: {
    palette: [COLOUR.courtyardWhite, COLOUR.clay, COLOUR.shade, COLOUR.chalk],
    paletteNames: ["Courtyard white", "Clay", "Vine shade", "Chalk"],
    values: ["Made in Tashkent, from fibre to finish", "Fewer, better pieces"],
    voice: "Plain, precise and warm.",
    references: ["Courtyard houses of the old city", "Vine shade (ishkom)", "Unbleached linen"],
  },
  requirements: [
    "Linen or cotton only.",
    "Two pieces on TOLA's shirt and trousers blocks.",
    "Colours from the brief's palette.",
    "A design note on every version.",
  ],
  deliverables: ["A signed-off shirt and trousers", "Renders for the SS26 lookbook"],
  timeline: {
    opensAt: "2025-04-01T10:00:00+05:00",
    submissionDeadline: "2025-05-30T18:00:00+05:00",
    reviewDate: "2025-06-10T12:00:00+05:00",
  },
  requiredRoles: [
    { role: "designer", count: 1 },
    { role: "textile_specialist", count: 1 },
    { role: "stylist", count: 1 },
    { role: "model", count: 1 },
  ],
  evaluationCriteria: [
    { id: "c-cl-brand", name: "Brand fit", description: "Reads as TOLA.", weight: 30 },
    { id: "c-cl-heat", name: "Made for the heat", description: "Cloth and colour that make sense at 40 °C.", weight: 25 },
    { id: "c-cl-colour", name: "Colour", description: "Cooler than the air; one palette across both pieces.", weight: 25 },
    { id: "c-cl-present", name: "Presentation", description: "Shows the linen honestly, creases included.", weight: 20 },
  ],
  compensation: {
    kind: "production",
    detail: "Selected designs go into TOLA's SS26 production with the team credited in the lookbook, and a design fee of UZS 6,000,000.",
  },
  ipTerms:
    "Teams keep authorship. Selected designs are licensed to TOLA for SS26 and SS27 production. Contributors may publish approved work to their Folio after TOLA's decision.",
  portfolioPolicy: "after_decision",
  status: "closed",
  plan: null,
  planApprovedByKey: null,
  publishedAt: "2025-04-01T10:00:00+05:00",
  createdAt: "2025-03-20T11:00:00+05:00",
};

/* ------------------------------------------------------------------ */
/* Halde Mørk — Second Life (closed, 2026) and Archive Tailoring (open) */
/* ------------------------------------------------------------------ */

const HM_IP =
  "Teams keep authorship and are credited by role. Halde Mørk may license selected designs for two seasons in exchange for the fee above. Work that is not selected remains the team's. Contributors may publish approved work to their Folio after our decision.";

const secondLife: SeedBrief = {
  key: "b-second-life",
  houseKey: H.halde,
  createdByKey: P.freja,
  language: "en",
  title: "Second Life — evening pieces from our archive",
  summary: "Two evening pieces, a dress and a pair of trousers, made only from the cloth in Halde Mørk's deadstock archive.",
  creativeDirection:
    "Our archive holds velvet, satin, jacquard and coating wool left over from ten years of collections. We want evening pieces that look intended, not salvaged: deep colour, one point of light, nothing added that we would have to buy.",
  targetAudience: "Women aged 30 to 55 in Copenhagen, Stockholm and Berlin who buy an evening piece to wear for a decade.",
  identity: {
    palette: [COLOUR.aubergine, COLOUR.bottleBlack, COLOUR.oxblood, COLOUR.oldGold, COLOUR.eveningGround],
    paletteNames: ["Aubergine", "Bottle black", "Oxblood", "Old gold", "Night"],
    values: ["The archive first", "Restraint over effect", "Made to be repaired"],
    voice: "Quiet and exact.",
    references: ["Candle-lit interiors", "Darned and mended textiles", "Scandinavian evening tailoring"],
  },
  requirements: [
    "Use only the archive fabrics: velvet, crêpe satin, floral jacquard and coating wool.",
    "One dress and one pair of trousers.",
    "No more than one patterned element per piece.",
    "Present in the evening environment.",
  ],
  deliverables: [
    "A signed-off dress and trousers",
    "Evening renders: front, back, three-quarter",
    "A note on which archive cloth each piece uses",
  ],
  timeline: {
    opensAt: "2026-02-01T12:00:00+05:00",
    submissionDeadline: "2026-04-06T18:00:00+05:00",
    reviewDate: "2026-04-20T12:00:00+05:00",
  },
  requiredRoles: [
    { role: "designer", count: 1 },
    { role: "textile_specialist", count: 1 },
    { role: "3d_artist", count: 1 },
    { role: "photographer", count: 1 },
  ],
  evaluationCriteria: [
    {
      id: "c-sl-archive",
      name: "Archive discipline",
      description: "Only archive cloth, and every choice justified by what the archive holds.",
      weight: 30,
    },
    { id: "c-sl-evening", name: "Evening presence", description: "Deep, intended, worth wearing for a decade.", weight: 25 },
    {
      id: "c-sl-house",
      name: "House signature",
      description: "Reads as Halde Mørk: restraint, depth, one point of light.",
      weight: 25,
    },
    { id: "c-sl-present", name: "Presentation", description: "Evening light that shows the pile and the sheen.", weight: 20 },
  ],
  compensation: {
    kind: "paid",
    detail: "EUR 4,000 design fee for the selected team and a production run of the selected trousers in AW26, credited to the team.",
  },
  ipTerms: HM_IP,
  portfolioPolicy: "after_decision",
  status: "closed",
  plan: null,
  planApprovedByKey: null,
  publishedAt: "2026-02-01T12:00:00+05:00",
  createdAt: "2026-01-15T12:00:00+05:00",
};

const archiveTailoring: SeedBrief = {
  key: "b-archive-tailoring",
  houseKey: H.halde,
  createdByKey: P.freja,
  language: "en",
  title: "Archive Tailoring — SS27",
  summary: "A tailored jacket and trousers for SS27, cut from the wool, linen and cotton in our archive.",
  creativeDirection:
    "Soft tailoring for a warm city summer: unlined where possible, the colours of dry stone and sea glass, cloth that shows its age honestly. One jacket and one trouser, worn together and apart.",
  targetAudience:
    "Women and men aged 30 to 50 who wear tailoring to work three days a week and want it to feel like weekend clothes.",
  identity: {
    palette: ["#d9d2c3", "#9aa79b", "#5d6b6a", "#2a2b2a"],
    paletteNames: ["Dry stone", "Sea glass", "Slate", "Charcoal"],
    values: ["The archive first", "Restraint over effect", "Made to be repaired"],
    voice: "Quiet and exact.",
    references: ["Dry stone walls", "Sea glass", "Unlined summer tailoring"],
  },
  requirements: [
    "Archive cloth only: wool herringbone, linen and poplin.",
    "A jacket and trousers on our blocks.",
    "Unlined or half-lined; show the lining decision.",
    "Two colourways.",
  ],
  deliverables: ["A signed-off jacket and trousers", "Two colourway alternatives", "Studio renders"],
  timeline: {
    opensAt: "2026-12-01T12:00:00+05:00",
    submissionDeadline: "2027-02-15T18:00:00+05:00",
    reviewDate: "2027-03-01T12:00:00+05:00",
  },
  requiredRoles: [
    { role: "designer", count: 1 },
    { role: "textile_specialist", count: 1 },
    { role: "3d_artist", count: 1 },
    { role: "stylist", count: 1 },
  ],
  evaluationCriteria: [
    { id: "c-at-archive", name: "Archive discipline", description: "Only archive cloth, chosen for a reason.", weight: 25 },
    { id: "c-at-tailoring", name: "Tailoring sense", description: "Proportion and restraint a tailor would respect.", weight: 30 },
    { id: "c-at-colour", name: "Colour", description: "Dry stone and sea glass; two colourways that both work.", weight: 25 },
    { id: "c-at-present", name: "Presentation", description: "Studio light that shows the cloth.", weight: 20 },
  ],
  compensation: {
    kind: "paid",
    detail:
      "EUR 5,000 design fee, production of the selected pieces in SS27, and a six-month remote collaboration contract for the selected designer.",
  },
  ipTerms: HM_IP,
  portfolioPolicy: "after_decision",
  status: "open",
  plan: null,
  planApprovedByKey: null,
  publishedAt: "2026-12-01T12:00:00+05:00",
  createdAt: "2026-11-25T12:00:00+05:00",
};

/** A complete draft, unpublished and without a plan: the presenter runs the AI Project Architect on it live. */
const resortDraft: SeedBrief = {
  key: "b-resort-2028",
  houseKey: H.halde,
  createdByKey: P.freja,
  language: "en",
  title: "Resort 2028 — knitwear from archive jersey",
  summary: "A resort capsule of four knit pieces from the jersey in our archive.",
  creativeDirection:
    "Knitwear for warm evenings by the sea: loose, dry to the touch, sun-faded colour with one saturated accent. Four pieces that pack into one bag and dress up for dinner.",
  targetAudience: "Travellers aged 30 to 60 who pack light and still dress for dinner.",
  identity: {
    palette: ["#e7dccb", "#c9b79c", "#8aa1a6", "#b8452f"],
    paletteNames: ["Sun-bleached sand", "Driftwood", "Faded sea", "Terracotta pot"],
    values: ["The archive first", "Restraint over effect", "Made to be repaired"],
    voice: "Quiet and exact.",
    references: ["Sun-faded beach towels", "Fishermen's jerseys", "Terracotta pots on a white wall"],
  },
  requirements: [
    "Jersey from the archive only.",
    "Four pieces: a top, a dress, trousers and a light cover-up.",
    "Sun-faded neutrals with one saturated accent.",
    "Each piece styled two ways.",
  ],
  deliverables: ["Four signed-off pieces", "Two styling alternatives per piece", "Daylight renders"],
  timeline: {
    opensAt: "2027-01-15T12:00:00+05:00",
    submissionDeadline: "2027-03-31T18:00:00+05:00",
    reviewDate: "2027-04-15T12:00:00+05:00",
  },
  requiredRoles: [
    { role: "designer", count: 2 },
    { role: "textile_specialist", count: 1 },
    { role: "stylist", count: 1 },
    { role: "photographer", count: 1 },
  ],
  evaluationCriteria: [
    { id: "c-rs-archive", name: "Archive discipline", description: "Only archive jersey, chosen for a reason.", weight: 25 },
    { id: "c-rs-resort", name: "Resort ease", description: "Packs small, wears easily, dresses up at night.", weight: 30 },
    { id: "c-rs-colour", name: "Colour", description: "Sun-faded neutrals with one saturated accent.", weight: 25 },
    { id: "c-rs-present", name: "Presentation", description: "Daylight renders that show the knit.", weight: 20 },
  ],
  compensation: {
    kind: "paid",
    detail: "EUR 6,000 design fee shared by the selected team and production of the capsule for Resort 2028.",
  },
  ipTerms: HM_IP,
  portfolioPolicy: "after_decision",
  status: "draft",
  plan: null,
  planApprovedByKey: null,
  publishedAt: null,
  createdAt: "2026-12-10T16:00:00+05:00",
};

/* ------------------------------------------------------------------ */
/* Chinor Knit — 2025 brief (Russian) and own-label brief (Uzbek)      */
/* ------------------------------------------------------------------ */

const knitEssentials: SeedBrief = {
  key: "b-knit-essentials",
  houseKey: H.chinor,
  createdByKey: P.otabek,
  language: "ru",
  title: "Базовый трикотаж — весна-лето 2026",
  summary: "Два мужских изделия из трикотажа для нашей первой собственной линии: поло и брюки.",
  creativeDirection:
    "Спортивный трикотаж, который можно носить в офис: плотный джерси, спокойные цвета, не больше одной контрастной детали. Пятнадцать лет мы шьём такое для европейских брендов, теперь хотим под своим именем.",
  targetAudience: "Мужчины 22–40 лет в Ташкенте и регионах; покупают на маркетплейсах и ценят качество трикотажа.",
  identity: {
    palette: [COLOUR.olive, COLOUR.milk, COLOUR.graphite, "#8c6a4f"],
    paletteNames: ["Олива", "Молочный", "Графит", "Орех"],
    values: ["Сделано в долине", "Качество на каждый день", "Честная цена"],
    voice: "Просто и по делу.",
    references: ["Хлопок Ферганской долины", "Спортивный трикотаж 1990-х"],
  },
  requirements: [
    "Только трикотаж (джерси) из библиотеки.",
    "Поло и брюки на наших базовых моделях.",
    "Не больше одной контрастной детали на изделие.",
    "Пояснение к каждой версии.",
  ],
  deliverables: ["Утверждённые поло и брюки", "Рендеры для карточек маркетплейса"],
  timeline: {
    opensAt: "2025-07-10T10:00:00+05:00",
    submissionDeadline: "2025-09-30T18:00:00+05:00",
    reviewDate: "2025-10-10T12:00:00+05:00",
  },
  requiredRoles: [
    { role: "designer", count: 1 },
    { role: "3d_artist", count: 2 },
    { role: "stylist", count: 1 },
  ],
  evaluationCriteria: [
    {
      id: "c-ke-commercial",
      name: "Коммерческий потенциал",
      description: "Будут ли это покупать на маркетплейсе по нашей цене.",
      weight: 30,
    },
    { id: "c-ke-knit", name: "Фактура трикотажа", description: "Плотность и поверхность читаются честно.", weight: 25 },
    { id: "c-ke-colour", name: "Цвет", description: "Спокойная палитра и одна контрастная деталь.", weight: 25 },
    { id: "c-ke-present", name: "Подача", description: "Рендеры, пригодные для карточки товара.", weight: 20 },
  ],
  compensation: {
    kind: "production",
    detail: "Отобранные модели идут в производство весна-лето 2026 под маркой Chinor; гонорар команде 5 000 000 сумов.",
  },
  ipTerms:
    "Авторство остаётся за командой. Отобранные модели Chinor Knit использует в производстве 24 месяца. Публикация в портфолио разрешена сразу после утверждения.",
  portfolioPolicy: "allowed",
  status: "closed",
  plan: null,
  planApprovedByKey: null,
  publishedAt: "2025-07-10T10:00:00+05:00",
  createdAt: "2025-07-01T10:00:00+05:00",
};

const ownLabel: SeedBrief = {
  key: "b-chinor-own-label",
  houseKey: H.chinor,
  createdByKey: P.otabek,
  language: "uz",
  title: "Oʻz brendimiz: erkaklar trikotaj kapsulasi, kuz-qish 2027",
  summary: "Chinor brendi uchun uchta erkaklar buyumi: polo, shim va yengil palto.",
  creativeDirection:
    "Namangan ustaxonalarining ish kiyimi va bugungi shahar uslubi. Zich trikotaj, tinch ranglar, bitta yorqin detal. Bu kiyimlarni oʻn besh yil boshqalar uchun tikdik, endi oʻz nomimiz bilan chiqaramiz.",
  targetAudience:
    "Toshkent va viloyatlardagi 22–40 yoshli erkaklar; marketpleyslardan xarid qiladi va trikotaj sifatini qadrlaydi.",
  identity: {
    palette: [COLOUR.olive, COLOUR.milk, COLOUR.graphite, "#8c6a4f"],
    paletteNames: ["Zaytun", "Sut rang", "Grafit", "Yongʻoq"],
    values: ["Vodiyda tayyorlangan", "Har kuni kiyiladigan sifat", "Halol narx"],
    voice: "Oddiy va aniq.",
    references: ["Fargʻona vodiysi paxtasi", "Ustaxona ish kiyimi", "Sport trikotaji"],
  },
  requirements: [
    "Faqat kutubxonadagi trikotaj va paxta matolar.",
    "Uchta buyum: polo, shim va yengil palto.",
    "Har bir buyumda bittadan ortiq kontrast detal boʻlmasin.",
    "Har bir versiyaga izoh yozilsin.",
  ],
  deliverables: ["Tasdiqlangan uchta buyum", "Marketpleys kartochkalari uchun renderlar"],
  timeline: {
    opensAt: "2026-11-05T10:00:00+05:00",
    submissionDeadline: "2027-01-31T18:00:00+05:00",
    reviewDate: "2027-02-10T12:00:00+05:00",
  },
  requiredRoles: [
    { role: "designer", count: 1 },
    { role: "textile_specialist", count: 1 },
    { role: "3d_artist", count: 1 },
    { role: "stylist", count: 1 },
  ],
  evaluationCriteria: [
    { id: "c-ol-brand", name: "Brend qiyofasi", description: "Chinor brendidek koʻrinadi: oddiy, mustahkam, halol.", weight: 30 },
    { id: "c-ol-cloth", name: "Mato va sifat", description: "Trikotaj zichligi va sirti toʻgʻri koʻrsatilgan.", weight: 25 },
    { id: "c-ol-colour", name: "Rang", description: "Tinch palitra va bitta kontrast detal.", weight: 25 },
    { id: "c-ol-present", name: "Taqdimot", description: "Marketpleys kartochkasiga tayyor renderlar.", weight: 20 },
  ],
  compensation: {
    kind: "paid",
    detail:
      "Tanlangan jamoaga 12 000 000 soʻm gonorar beriladi, kapsula Chinor brendi ostida ishlab chiqariladi va jamoa aʼzolari lukbukda koʻrsatiladi.",
  },
  ipTerms:
    "Mualliflik jamoada qoladi. Tanlangan modellardan Chinor Knit 24 oy davomida ishlab chiqarishda foydalanadi. Ishlarni portfolioga joylash qaror eʼlon qilingandan keyin ruxsat etiladi.",
  portfolioPolicy: "after_decision",
  status: "open",
  plan: null,
  planApprovedByKey: null,
  publishedAt: "2026-11-05T10:00:00+05:00",
  createdAt: "2026-11-01T10:00:00+05:00",
};

export const BRIEFS = {
  tashkentModernism,
  courtyardLinen,
  secondLife,
  archiveTailoring,
  resortDraft,
  knitEssentials,
  ownLabel,
} satisfies Record<string, SeedBrief>;

export const B = Object.fromEntries(Object.entries(BRIEFS).map(([slot, b]) => [slot, b.key])) as Record<
  keyof typeof BRIEFS,
  string
>;

export const briefs: SeedBrief[] = Object.values(BRIEFS);

/** Criteria for sign-off on projects without a brief (self-initiated work). */
export const STUDIO_CRITERIA: Criterion[] = [
  { id: "c-st-idea", name: "Idea", description: "A clear point of view, carried through.", weight: 30 },
  { id: "c-st-colour", name: "Colour and material", description: "Palette and cloth that serve the idea.", weight: 25 },
  { id: "c-st-craft", name: "Craft", description: "Precise, finished decisions; nothing left to chance.", weight: 25 },
  { id: "c-st-present", name: "Presentation", description: "Light and camera that show the work honestly.", weight: 20 },
];

/** Criteria the Ustaxona school uses for graduation reviews (written in Uzbek by the school). */
export const SCHOOL_CRITERIA: Criterion[] = [
  { id: "c-ux-idea", name: "Gʻoya", description: "Aniq nuqtai nazar va uning izchil davom ettirilishi.", weight: 30 },
  { id: "c-ux-colour", name: "Rang va mato", description: "Gʻoyaga xizmat qiladigan palitra va mato.", weight: 25 },
  { id: "c-ux-craft", name: "Mahorat", description: "Aniq va tugallangan qarorlar.", weight: 25 },
  { id: "c-ux-present", name: "Taqdimot", description: "Ishni halol koʻrsatadigan yorugʻlik va kamera.", weight: 20 },
];
