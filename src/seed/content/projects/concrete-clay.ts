/**
 * The live demo project: a team answering TOLA's Tashkent Modernism brief, on the garments the real library has
 * (shirt, trousers, dress; D-product-4).
 *
 * Where the story stands on demo day (13 December 2026):
 * - Look 01 Overshirt (TOLA's shirt block in brushed coating wool): TOLA's art director asked for changes on V3
 *   (sand collar cuts the line; the buttons should come from the mosaic family). His pinned note on the collar is
 *   OPEN — the designer answers it live: tonal collar + teal buttons → new version → sign-off request → approval →
 *   evidence. Two alternatives exist: "Indigo night" (colourway, the AD wants to keep it as a second colourway) and
 *   "City styling".
 * - Look 02 Trousers: signed off on 8 December (credits the textile specialist and the photographer, not the
 *   designer, so the designer's first house-verified evidence is the live approval).
 * - Look 03 Dress: in progress, with an open fit note from the 9 December toile fitting.
 * OWNER: atelier-product.
 */
import { BRIEFS } from "../briefs";
import { FABRIC } from "../library-ids";
import { P } from "../people";
import { COLOUR, garment } from "../state";
import type { SeedDesign, SeedNote, SeedProject, SeedReview } from "../types";

const shirt = garment("shirt");
const trousers = garment("trousers");
const dress = garment("dress");

/* ---------------------------- Look 01 — Overshirt ---------------------------- */

const shirtV1 = shirt.start();
const shirtV2 = shirt.next(shirtV1, {
  parts: {
    body: { material: FABRIC.woolCoating, color: COLOUR.concreteSand },
    buttons: { color: COLOUR.ochre },
  },
});
const shirtV3 = shirt.next(shirtV2, {
  parts: {
    body: { color: COLOUR.brickTerracotta },
    collar: { material: FABRIC.woolCoating, color: COLOUR.concreteSand },
  },
});
const shirtV4Indigo = shirt.next(shirtV3, {
  parts: {
    body: { color: COLOUR.indigoNight },
    collar: { color: COLOUR.indigoNight },
    buttons: { color: COLOUR.mosaicTeal },
  },
});
const shirtV5City = shirt.next(shirtV3, {
  addAccessories: [
    { slot: "bag", id: "acc-tote" },
    { slot: "shoe", id: "acc-shoes" },
  ],
});

const overshirtDesign: SeedDesign = {
  key: "d-cc-overshirt",
  title: "Look 01 — Overshirt",
  category: "shirt",
  garmentId: shirt.id,
  createdByKey: P.bekzod,
  createdAt: "2026-11-20T11:00:00+05:00",
  alternatives: [
    {
      key: "a-cc-overshirt-line",
      name: "Line",
      kind: "main",
      forkedFromVersionKey: null,
      createdByKey: P.bekzod,
      createdAt: "2026-11-20T11:00:00+05:00",
    },
    {
      key: "a-cc-overshirt-indigo",
      name: "Indigo night",
      kind: "colourway",
      forkedFromVersionKey: "v-cc-overshirt-3",
      createdByKey: P.zarina,
      createdAt: "2026-12-03T16:30:00+05:00",
    },
    {
      key: "a-cc-overshirt-city",
      name: "City styling",
      kind: "styling",
      forkedFromVersionKey: "v-cc-overshirt-3",
      createdByKey: P.laylo,
      createdAt: "2026-12-05T10:15:00+05:00",
    },
  ],
  versions: [
    {
      key: "v-cc-overshirt-1",
      alternativeKey: "a-cc-overshirt-line",
      authorKey: P.bekzod,
      credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Placed TOLA's core shirt block on the dress form and checked its scale" }],
      note: "TOLA's core shirt block as authored, on the dress form in atelier light. Scale checked against the form before anyone starts on colour.",
      origin: "import",
      state: shirtV1,
      at: "2026-11-20T11:00:00+05:00",
    },
    {
      key: "v-cc-overshirt-2",
      alternativeKey: "a-cc-overshirt-line",
      authorKey: P.zarina,
      credits: [
        { personKey: P.zarina, role: "textile_specialist", contribution: "Body to brushed coating wool in concrete sand; buttons to ochre" },
      ],
      note: "Brushed coating wool turns the shirt block into an overshirt with a straight, architectural line, and concrete sand reads as poured concrete without going grey. Ochre buttons are the one warm flash on the placket: the brick under the render.",
      origin: "manual",
      state: shirtV2,
      at: "2026-11-24T15:20:00+05:00",
    },
    {
      key: "v-cc-overshirt-3",
      alternativeKey: "a-cc-overshirt-line",
      authorKey: P.nilufar,
      credits: [{ personKey: P.nilufar, role: "designer", contribution: "Body to brick terracotta; collar kept in concrete sand" }],
      note: "Moved the body to terracotta: the brick of the old city against the concrete of the new. The collar stays in sand so the face is framed by the lighter tone.",
      origin: "manual",
      state: shirtV3,
      at: "2026-12-02T12:10:00+05:00",
    },
    {
      key: "v-cc-overshirt-4",
      alternativeKey: "a-cc-overshirt-indigo",
      authorKey: P.zarina,
      credits: [
        { personKey: P.zarina, role: "textile_specialist", contribution: "Indigo night colourway: indigo body and collar, mosaic-teal buttons" },
      ],
      note: "An evening colourway for the dinner the brief mentions. Indigo coating wool with teal buttons: the metro mosaic after dark. Here the collar goes tonal with the body.",
      origin: "manual",
      state: shirtV4Indigo,
      at: "2026-12-03T16:40:00+05:00",
    },
    {
      key: "v-cc-overshirt-5",
      alternativeKey: "a-cc-overshirt-city",
      authorKey: P.laylo,
      credits: [{ personKey: P.laylo, role: "stylist", contribution: "City styling: structured tote and plain leather shoes" }],
      note: "The overshirt as a workday look: a structured tote and plain leather shoes, both quiet, so terracotta stays the only colour.",
      origin: "manual",
      state: shirtV5City,
      at: "2026-12-05T10:30:00+05:00",
    },
  ],
};

/* ---------------------------- Look 02 — Trousers ---------------------------- */

const trousersV1 = trousers.start();
const trousersV2 = trousers.next(trousersV1, {
  parts: {
    body: { material: FABRIC.woolHerringbone, color: COLOUR.chalk, pattern: { scale: 1.4, rotation: 0, offset: [0, 0] } },
  },
});
const trousersV3 = trousers.next(trousersV2, {
  parts: { button: { color: COLOUR.brickTerracotta } },
});
const trousersV4 = trousers.next(trousersV3, {
  presentation: { environment: "studio", exposure: 1.1, camera: trousers.camera("threeQuarterLeft") },
});

const trousersDesign: SeedDesign = {
  key: "d-cc-trousers",
  title: "Look 02 — Trousers",
  category: "trousers",
  garmentId: trousers.id,
  createdByKey: P.bekzod,
  createdAt: "2026-11-20T11:30:00+05:00",
  alternatives: [
    {
      key: "a-cc-trousers-line",
      name: "Line",
      kind: "main",
      forkedFromVersionKey: null,
      createdByKey: P.bekzod,
      createdAt: "2026-11-20T11:30:00+05:00",
    },
  ],
  versions: [
    {
      key: "v-cc-trousers-1",
      alternativeKey: "a-cc-trousers-line",
      authorKey: P.bekzod,
      credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Placed TOLA's core trousers block on the dress form and checked its scale" }],
      note: "TOLA's core trousers block as authored, on the dress form. Scale checked.",
      origin: "import",
      state: trousersV1,
      at: "2026-11-20T11:30:00+05:00",
    },
    {
      key: "v-cc-trousers-2",
      alternativeKey: "a-cc-trousers-line",
      authorKey: P.zarina,
      credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Body to chalk wool herringbone at pattern scale 1.4" }],
      note: "Wool herringbone in chalk has the texture of precast concrete panels. At pattern scale 1.0 the chevrons turn to noise; at 1.4 they read from a metre away, which is what the brief asks for.",
      origin: "manual",
      state: trousersV2,
      at: "2026-11-25T12:00:00+05:00",
    },
    {
      key: "v-cc-trousers-3",
      alternativeKey: "a-cc-trousers-line",
      authorKey: P.zarina,
      credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Button in brick terracotta" }],
      note: "One accent only: a terracotta button ties the trousers to the overshirt without repeating it.",
      origin: "manual",
      state: trousersV3,
      at: "2026-11-27T17:00:00+05:00",
    },
    {
      key: "v-cc-trousers-4",
      alternativeKey: "a-cc-trousers-line",
      authorKey: P.elena,
      credits: [{ personKey: P.elena, role: "photographer", contribution: "Studio light and three-quarter camera for the lookbook" }],
      note: "Студийный свет и ракурс три четверти слева: ёлочка читается объёмно, терракотовая пуговица не теряется на светлом фоне.",
      origin: "manual",
      state: trousersV4,
      at: "2026-12-06T11:00:00+05:00",
    },
  ],
};

/* ---------------------------- Look 03 — Dress ---------------------------- */

const dressV1 = dress.start();
const dressV2 = dress.next(dressV1, { parts: { body: { material: FABRIC.crepeSatin, color: COLOUR.mosaicTeal } } });
const dressV3 = dress.next(dressV2, { parts: { trim: { material: FABRIC.crepeSatin, color: COLOUR.ochre } } });

const dressDesign: SeedDesign = {
  key: "d-cc-dress",
  title: "Look 03 — Dress",
  category: "dress",
  garmentId: dress.id,
  createdByKey: P.bekzod,
  createdAt: "2026-11-21T10:00:00+05:00",
  alternatives: [
    {
      key: "a-cc-dress-line",
      name: "Line",
      kind: "main",
      forkedFromVersionKey: null,
      createdByKey: P.bekzod,
      createdAt: "2026-11-21T10:00:00+05:00",
    },
  ],
  versions: [
    {
      key: "v-cc-dress-1",
      alternativeKey: "a-cc-dress-line",
      authorKey: P.bekzod,
      credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Placed TOLA's core dress block on the dress form and checked its scale" }],
      note: "TOLA's core dress block as authored, on the dress form. Scale checked.",
      origin: "import",
      state: dressV1,
      at: "2026-11-21T10:00:00+05:00",
    },
    {
      key: "v-cc-dress-2",
      alternativeKey: "a-cc-dress-line",
      authorKey: P.nilufar,
      credits: [{ personKey: P.nilufar, role: "designer", contribution: "Body in mosaic-teal crêpe satin" }],
      note: "Mosaic teal in satin for the dinner look: the one cool tone in the capsule, the colour of the tiles after rain.",
      origin: "manual",
      state: dressV2,
      at: "2026-12-04T18:00:00+05:00",
    },
    {
      key: "v-cc-dress-3",
      alternativeKey: "a-cc-dress-line",
      authorKey: P.zarina,
      credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Trim in ochre satin" }],
      note: "An ochre satin trim brings the dress back to the brick and clay of the other two looks. Without it the teal floats away from the capsule.",
      origin: "manual",
      state: dressV3,
      at: "2026-12-10T13:00:00+05:00",
    },
  ],
};

/* ---------------------------- Notes ---------------------------- */

const notes: SeedNote[] = [
  {
    key: "n-cc-trousers-scale",
    designKey: "d-cc-trousers",
    versionKey: "v-cc-trousers-2",
    kind: "note",
    authorKey: P.zarina,
    body: "Pattern scale 1.4 is deliberate: at 1.0 the herringbone turns into noise on screen and in the printed lookbook.",
    anchor: { partId: trousers.part("body"), face: "front", u: 0.6357, v: 0.6011, inset: 0.2243, view: "front" },
    at: "2026-11-25T12:10:00+05:00",
  },
  {
    key: "n-cc-trousers-styling",
    designKey: "d-cc-trousers",
    versionKey: "v-cc-trousers-3",
    kind: "note",
    authorKey: P.laylo,
    body: "Для этих брюк аксессуары не нужны: пуговица уже делает акцент. Оставляю образ чистым.",
    anchor: null,
    at: "2026-11-28T10:00:00+05:00",
  },
  {
    key: "n-cc-overshirt-fit",
    designKey: "d-cc-overshirt",
    versionKey: "v-cc-overshirt-3",
    kind: "fit",
    authorKey: P.aziza,
    body: "4-dekabrdagi kiyib koʻrishda maketning yelkasi 1 sm oldinga ketdi, yeng boshi tor. Bu andozada tuzatiladi: rang va matoga taʼsiri yoʻq.",
    anchor: { partId: shirt.part("body"), face: "front", u: 0.1986, v: 0.8921, inset: 0.5546, view: "front" },
    at: "2026-12-04T17:40:00+05:00",
    replies: [
      {
        key: "n-cc-overshirt-fit-r1",
        authorKey: P.nilufar,
        body: "Rahmat, Aziza! TOLA konstruktoriga yubordim, yangi maket 18-dekabrda tayyor boʻladi.",
        at: "2026-12-05T09:10:00+05:00",
      },
    ],
    resolved: { byKey: P.nilufar, at: "2026-12-05T09:12:00+05:00" },
  },
  {
    key: "n-cc-overshirt-city",
    designKey: "d-cc-overshirt",
    versionKey: "v-cc-overshirt-5",
    kind: "note",
    authorKey: P.elena,
    body: "Сумка и туфли в спокойных тонах хорошо держат акцент на терракоте. Для лукбука предлагаю три четверти слева и мягкий свет: так фактура шерсти читается лучше.",
    anchor: null,
    at: "2026-12-06T14:00:00+05:00",
  },
  {
    key: "n-cc-overshirt-collar",
    designKey: "d-cc-overshirt",
    versionKey: "v-cc-overshirt-3",
    reviewKey: "r-cc-overshirt-1",
    kind: "note",
    authorKey: P.akmal,
    body: "The sand collar cuts the line at the neck: from across a room the overshirt reads as two pieces. Try it tonal with the body.",
    anchor: { partId: shirt.part("collar"), face: "front", u: 0.4858, v: 0.5404, inset: 0.0349, view: "front" },
    at: "2026-12-09T11:05:00+05:00",
  },
  {
    key: "n-cc-overshirt-indigo",
    designKey: "d-cc-overshirt",
    versionKey: "v-cc-overshirt-4",
    kind: "note",
    authorKey: P.akmal,
    body: "Keep this one. Indigo is a real second colourway for the evening customer; we may produce both.",
    anchor: null,
    at: "2026-12-09T11:20:00+05:00",
  },
  {
    key: "n-cc-dress-hem",
    designKey: "d-cc-dress",
    versionKey: "v-cc-dress-2",
    kind: "fit",
    authorKey: P.aziza,
    body: "9-dekabrdagi kiyib koʻrishda maket etagi tizzadan 4 sm pastga tushdi: kapsuladagi boshqa buyumlardan uzunroq koʻrinadi. 18-dekabrdagi kiyib koʻrishda yana tekshiraman.",
    anchor: { partId: dress.part("body"), face: "front", u: 0.3571, v: 0.1017, inset: 0.1432, view: "front" },
    at: "2026-12-09T17:20:00+05:00",
  },
];

/* ---------------------------- Sign-off ---------------------------- */

const reviews: SeedReview[] = [
  {
    key: "r-cc-trousers-1",
    designKey: "d-cc-trousers",
    versionKey: "v-cc-trousers-4",
    baseVersionKey: "v-cc-trousers-1",
    title: "Look 02 — Trousers: sign-off",
    message: "Ready for sign-off: chalk herringbone and a single terracotta button; studio light by Elena.",
    requestedByKey: P.nilufar,
    reviewerKeys: [P.akmal],
    at: "2026-12-07T10:00:00+05:00",
    decisions: [
      {
        key: "rd-cc-trousers-1",
        reviewerKey: P.akmal,
        reviewerRole: "art_director",
        decision: "approve",
        scores: [
          { criterionId: "c-tm-brand", score: 5, note: "Exactly TOLA: quiet, textured, one accent." },
          { criterionId: "c-tm-colour", score: 4, note: "Chalk and terracotta work; the button could read a little stronger in the render." },
          { criterionId: "c-tm-capsule", score: 4, note: "Ties to the overshirt through the button." },
          { criterionId: "c-tm-wear", score: 5, note: "Trousers for every working day." },
          { criterionId: "c-tm-present", score: 4, note: "The studio light flatters the herringbone; add a back view." },
        ],
        summary:
          "Approved. Chalk herringbone with a single terracotta accent is the restraint we asked for, and the button ties the trousers to the overshirt. Keep this light for the lookbook and add a back view.",
        at: "2026-12-08T15:30:00+05:00",
      },
    ],
  },
  {
    key: "r-cc-overshirt-1",
    designKey: "d-cc-overshirt",
    versionKey: "v-cc-overshirt-3",
    baseVersionKey: "v-cc-overshirt-1",
    title: "Look 01 — Overshirt: sign-off",
    message: "Terracotta body with a sand collar and ochre buttons. The fit note from the 4 December fitting is with TOLA's pattern maker.",
    requestedByKey: P.nilufar,
    reviewerKeys: [P.akmal],
    at: "2026-12-06T10:00:00+05:00",
    decisions: [
      {
        key: "rd-cc-overshirt-1",
        reviewerKey: P.akmal,
        reviewerRole: "art_director",
        decision: "request_changes",
        scores: [
          { criterionId: "c-tm-brand", score: 4, note: "TOLA's colour story, clearly." },
          { criterionId: "c-tm-colour", score: 3, note: "Terracotta is right; the sand collar and ochre buttons pull in two directions." },
          { criterionId: "c-tm-capsule", score: 3, note: "At the neck it reads apart from the trousers and the dress." },
          { criterionId: "c-tm-wear", score: 4, note: "A real winter layer for our customer." },
          { criterionId: "c-tm-present", score: 3, note: "Flat atelier light; fine for now." },
        ],
        summary:
          "The terracotta is right for the capsule and it is TOLA. Two things before I sign. The sand collar cuts the line at the neck: from across a room the overshirt reads as two pieces. And the buttons should come from the capsule's mosaic family rather than stand apart. Try a tonal collar and teal buttons, then send it back.",
        at: "2026-12-09T11:00:00+05:00",
      },
    ],
  },
];

export const concreteClay: SeedProject = {
  key: "p-concrete-clay",
  title: "Concrete & Clay — TOLA AW27",
  description:
    "Our answer to TOLA's Tashkent Modernism brief: an overshirt, trousers and a dress in concrete sand, brick terracotta and mosaic teal. The city's 1970s facades, worn as cloth.",
  visibility: "brief",
  status: "active",
  briefKey: BRIEFS.tashkentModernism.key,
  ownerKey: P.nilufar,
  createdAt: "2026-11-18T10:00:00+05:00",
  members: [
    { personKey: P.nilufar, roles: ["designer"], joinedAt: "2026-11-18T10:00:00+05:00" },
    { personKey: P.zarina, roles: ["textile_specialist"], joinedAt: "2026-11-18T14:00:00+05:00" },
    { personKey: P.bekzod, roles: ["3d_artist"], joinedAt: "2026-11-18T14:30:00+05:00" },
    { personKey: P.laylo, roles: ["stylist"], joinedAt: "2026-11-19T09:00:00+05:00" },
    { personKey: P.elena, roles: ["photographer"], joinedAt: "2026-11-19T09:30:00+05:00" },
    { personKey: P.aziza, roles: ["model"], joinedAt: "2026-11-19T11:00:00+05:00" },
    { personKey: P.akmal, roles: ["art_director"], joinedAt: "2026-11-19T16:00:00+05:00" },
  ],
  planStartsAt: "2026-11-18T10:00:00+05:00",
  taskProgress: [
    { taskKey: "t1", status: "done", assigneeKey: P.nilufar },
    { taskKey: "t2", status: "done", assigneeKey: P.zarina },
    { taskKey: "t3", status: "done", assigneeKey: P.bekzod },
    { taskKey: "t4", status: "doing", assigneeKey: P.nilufar },
    { taskKey: "t5", status: "done", assigneeKey: P.zarina },
    { taskKey: "t6", status: "doing", assigneeKey: P.nilufar },
    { taskKey: "t7", status: "doing", assigneeKey: P.aziza },
    { taskKey: "t8", status: "doing", assigneeKey: P.zarina },
    { taskKey: "t9", status: "doing", assigneeKey: P.laylo },
    { taskKey: "t10", status: "doing", assigneeKey: P.akmal },
    { taskKey: "t11", status: "todo", assigneeKey: P.elena },
    { taskKey: "t12", status: "todo", assigneeKey: P.nilufar },
  ],
  designs: [overshirtDesign, trousersDesign, dressDesign],
  notes,
  reviews,
};
