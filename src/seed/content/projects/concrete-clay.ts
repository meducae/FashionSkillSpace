/**
 * The live demo project: a team answering TOLA's Tashkent Modernism brief.
 *
 * Where the story stands on demo day (13 December 2026):
 * - Look 01 Coat: TOLA's art director asked for changes on V3 (sand collar cuts the line; lining should come from the
 *   mosaic family). His pinned note on the collar is OPEN — the designer answers it live: tonal collar + teal lining
 *   → new version → sign-off request → approval → evidence. Two alternatives exist: "Indigo night" (colourway, the
 *   AD wants to keep it as a second colourway) and "City styling".
 * - Look 02 Jacket: signed off on 8 December (credits the textile specialist and the photographer, not the designer,
 *   so the designer's first house-verified evidence is the live coat approval).
 * - Look 03 Dress: in progress, with an open fit note from the 9 December toile fitting.
 * OWNER: atelier-product.
 */
import { BRIEFS } from "../briefs";
import { FABRIC } from "../library-ids";
import { P } from "../people";
import { CAMERA, COLOUR, garment } from "../state";
import type { SeedDesign, SeedNote, SeedProject, SeedReview } from "../types";

const coat = garment("coat");
const jacket = garment("jacket");
const dress = garment("dress");

/* ---------------------------- Look 01 — Coat ---------------------------- */

const coatV1 = coat.start();
const coatV2 = coat.next(coatV1, {
  parts: {
    shell: { material: FABRIC.woolGabardine, color: COLOUR.concreteSand },
    lining: { material: FABRIC.cottonPoplin, color: COLOUR.ochre },
  },
});
const coatV3 = coat.next(coatV2, {
  parts: {
    shell: { color: COLOUR.brickTerracotta },
    collar: { material: FABRIC.woolGabardine, color: COLOUR.concreteSand },
  },
});
const coatV4Indigo = coat.next(coatV3, {
  parts: {
    shell: { color: COLOUR.indigoNight },
    collar: { color: COLOUR.indigoNight },
    lining: { material: FABRIC.silkSatin, color: COLOUR.mosaicTeal },
  },
});
const coatV5City = coat.next(coatV3, {
  addAccessories: [
    { slot: "bag", id: "acc-tote" },
    { slot: "shoe", id: "acc-shoes" },
  ],
});

const coatDesign: SeedDesign = {
  key: "d-cc-coat",
  title: "Look 01 — Coat",
  category: "coat",
  garmentId: coat.id,
  createdByKey: P.bekzod,
  createdAt: "2026-11-20T11:00:00+05:00",
  alternatives: [
    {
      key: "a-cc-coat-line",
      name: "Line",
      kind: "main",
      forkedFromVersionKey: null,
      createdByKey: P.bekzod,
      createdAt: "2026-11-20T11:00:00+05:00",
    },
    {
      key: "a-cc-coat-indigo",
      name: "Indigo night",
      kind: "colourway",
      forkedFromVersionKey: "v-cc-coat-3",
      createdByKey: P.zarina,
      createdAt: "2026-12-03T16:30:00+05:00",
    },
    {
      key: "a-cc-coat-city",
      name: "City styling",
      kind: "styling",
      forkedFromVersionKey: "v-cc-coat-3",
      createdByKey: P.laylo,
      createdAt: "2026-12-05T10:15:00+05:00",
    },
  ],
  versions: [
    {
      key: "v-cc-coat-1",
      alternativeKey: "a-cc-coat-line",
      authorKey: P.bekzod,
      credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Placed TOLA's core coat block on the dress form and checked its scale" }],
      note: "TOLA's core coat block as authored, on the dress form in atelier light. Scale checked against the form before anyone starts on colour.",
      origin: "import",
      state: coatV1,
      at: "2026-11-20T11:00:00+05:00",
    },
    {
      key: "v-cc-coat-2",
      alternativeKey: "a-cc-coat-line",
      authorKey: P.zarina,
      credits: [
        { personKey: P.zarina, role: "textile_specialist", contribution: "Shell to wool gabardine in concrete sand; lining to ochre cotton poplin" },
      ],
      note: "Gabardine holds the block's straight, architectural line, and concrete sand reads as poured concrete without going grey. The ochre poplin lining is the flash when the coat opens: the brick under the render.",
      origin: "manual",
      state: coatV2,
      at: "2026-11-24T15:20:00+05:00",
    },
    {
      key: "v-cc-coat-3",
      alternativeKey: "a-cc-coat-line",
      authorKey: P.nilufar,
      credits: [{ personKey: P.nilufar, role: "designer", contribution: "Shell to brick terracotta; collar kept in concrete sand" }],
      note: "Moved the shell to terracotta: the brick of the old city against the concrete of the new. The collar stays in sand so the face is framed by the lighter tone.",
      origin: "manual",
      state: coatV3,
      at: "2026-12-02T12:10:00+05:00",
    },
    {
      key: "v-cc-coat-4",
      alternativeKey: "a-cc-coat-indigo",
      authorKey: P.zarina,
      credits: [
        { personKey: P.zarina, role: "textile_specialist", contribution: "Indigo night colourway: indigo shell and collar, mosaic-teal satin lining" },
      ],
      note: "An evening colourway for the dinner the brief mentions. Indigo gabardine with a teal satin lining: the metro mosaic after dark. Here the collar goes tonal with the shell.",
      origin: "manual",
      state: coatV4Indigo,
      at: "2026-12-03T16:40:00+05:00",
    },
    {
      key: "v-cc-coat-5",
      alternativeKey: "a-cc-coat-city",
      authorKey: P.laylo,
      credits: [{ personKey: P.laylo, role: "stylist", contribution: "City styling: structured tote and plain leather shoes" }],
      note: "The coat as a workday look: a structured tote and plain leather shoes, both quiet, so terracotta stays the only colour.",
      origin: "manual",
      state: coatV5City,
      at: "2026-12-05T10:30:00+05:00",
    },
  ],
};

/* ---------------------------- Look 02 — Jacket ---------------------------- */

const jacketV1 = jacket.start();
const jacketV2 = jacket.next(jacketV1, {
  parts: {
    shell: { material: FABRIC.woolBoucle, color: COLOUR.chalk, pattern: { scale: 1.4, rotation: 0, offset: [0, 0] } },
    lining: { material: FABRIC.cottonPoplin, color: COLOUR.mosaicTeal },
  },
});
const jacketV3 = jacket.next(jacketV2, {
  parts: { lapel: { material: FABRIC.woolGabardine, color: COLOUR.brickTerracotta } },
});
const jacketV4 = jacket.next(jacketV3, {
  presentation: { environment: "studio", exposure: 1.1, camera: CAMERA.threeQuarterLeft },
});

const jacketDesign: SeedDesign = {
  key: "d-cc-jacket",
  title: "Look 02 — Jacket",
  category: "jacket",
  garmentId: jacket.id,
  createdByKey: P.bekzod,
  createdAt: "2026-11-20T11:30:00+05:00",
  alternatives: [
    {
      key: "a-cc-jacket-line",
      name: "Line",
      kind: "main",
      forkedFromVersionKey: null,
      createdByKey: P.bekzod,
      createdAt: "2026-11-20T11:30:00+05:00",
    },
  ],
  versions: [
    {
      key: "v-cc-jacket-1",
      alternativeKey: "a-cc-jacket-line",
      authorKey: P.bekzod,
      credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Placed TOLA's core jacket block on the dress form and checked its scale" }],
      note: "TOLA's core jacket block as authored, on the dress form. Scale checked.",
      origin: "import",
      state: jacketV1,
      at: "2026-11-20T11:30:00+05:00",
    },
    {
      key: "v-cc-jacket-2",
      alternativeKey: "a-cc-jacket-line",
      authorKey: P.zarina,
      credits: [
        {
          personKey: P.zarina,
          role: "textile_specialist",
          contribution: "Shell to chalk wool bouclé at pattern scale 1.4; lining to mosaic-teal poplin",
        },
      ],
      note: "Bouclé in chalk has the texture of precast concrete panels. At pattern scale 1.0 the loops turn to noise; at 1.4 they read from a metre away, which is what the brief asks for.",
      origin: "manual",
      state: jacketV2,
      at: "2026-11-25T12:00:00+05:00",
    },
    {
      key: "v-cc-jacket-3",
      alternativeKey: "a-cc-jacket-line",
      authorKey: P.zarina,
      credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Lapel in brick-terracotta gabardine" }],
      note: "One accent only: a terracotta lapel ties the jacket to the coat without repeating it.",
      origin: "manual",
      state: jacketV3,
      at: "2026-11-27T17:00:00+05:00",
    },
    {
      key: "v-cc-jacket-4",
      alternativeKey: "a-cc-jacket-line",
      authorKey: P.elena,
      credits: [{ personKey: P.elena, role: "photographer", contribution: "Studio light and three-quarter camera for the lookbook" }],
      note: "Студийный свет и ракурс три четверти слева: букле читается объёмно, терракотовый лацкан не теряется на светлом фоне.",
      origin: "manual",
      state: jacketV4,
      at: "2026-12-06T11:00:00+05:00",
    },
  ],
};

/* ---------------------------- Look 03 — Dress ---------------------------- */

const dressV1 = dress.start();
const dressV2 = dress.next(dressV1, { parts: { body: { material: FABRIC.silkSatin, color: COLOUR.mosaicTeal } } });
const dressV3 = dress.next(dressV2, { parts: { trim: { material: FABRIC.silkSatin, color: COLOUR.ochre } } });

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
      credits: [{ personKey: P.nilufar, role: "designer", contribution: "Body in mosaic-teal silk satin" }],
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
    key: "n-cc-jacket-scale",
    designKey: "d-cc-jacket",
    versionKey: "v-cc-jacket-2",
    kind: "note",
    authorKey: P.zarina,
    body: "Pattern scale 1.4 is deliberate: at 1.0 the bouclé loops turn into noise on screen and in the printed lookbook.",
    anchor: { partId: jacket.part("shell"), face: "front", u: 0.62, v: 0.5, view: "front" },
    at: "2026-11-25T12:10:00+05:00",
  },
  {
    key: "n-cc-jacket-styling",
    designKey: "d-cc-jacket",
    versionKey: "v-cc-jacket-3",
    kind: "note",
    authorKey: P.laylo,
    body: "Для этого жакета аксессуары не нужны: лацкан уже делает акцент. Оставляю образ чистым.",
    anchor: null,
    at: "2026-11-28T10:00:00+05:00",
  },
  {
    key: "n-cc-coat-fit",
    designKey: "d-cc-coat",
    versionKey: "v-cc-coat-3",
    kind: "fit",
    authorKey: P.aziza,
    body: "4-dekabrdagi kiyib koʻrishda maketning yelkasi 1 sm oldinga ketdi, yeng boshi tor. Bu andozada tuzatiladi: rang va matoga taʼsiri yoʻq.",
    anchor: { partId: coat.part("shell"), face: "front", u: 0.2, v: 0.9, view: "front" },
    at: "2026-12-04T17:40:00+05:00",
    replies: [
      {
        key: "n-cc-coat-fit-r1",
        authorKey: P.nilufar,
        body: "Rahmat, Aziza! TOLA konstruktoriga yubordim, yangi maket 18-dekabrda tayyor boʻladi.",
        at: "2026-12-05T09:10:00+05:00",
      },
    ],
    resolved: { byKey: P.nilufar, at: "2026-12-05T09:12:00+05:00" },
  },
  {
    key: "n-cc-coat-city",
    designKey: "d-cc-coat",
    versionKey: "v-cc-coat-5",
    kind: "note",
    authorKey: P.elena,
    body: "Сумка и туфли в спокойных тонах хорошо держат акцент на терракоте. Для лукбука предлагаю три четверти слева и мягкий свет: так фактура габардина читается лучше.",
    anchor: null,
    at: "2026-12-06T14:00:00+05:00",
  },
  {
    key: "n-cc-coat-collar",
    designKey: "d-cc-coat",
    versionKey: "v-cc-coat-3",
    reviewKey: "r-cc-coat-1",
    kind: "note",
    authorKey: P.akmal,
    body: "The sand collar cuts the line at the neck: from across a room the coat reads as two pieces. Try it tonal with the shell.",
    anchor: { partId: coat.part("collar"), face: "front", u: 0.5, v: 0.55, view: "front" },
    at: "2026-12-09T11:05:00+05:00",
  },
  {
    key: "n-cc-coat-indigo",
    designKey: "d-cc-coat",
    versionKey: "v-cc-coat-4",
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
    body: "9-dekabrdagi kiyib koʻrishda maket etagi tizzadan 4 sm pastga tushdi: kapsuladagi paltodan uzunroq koʻrinadi. 18-dekabrdagi kiyib koʻrishda yana tekshiraman.",
    anchor: { partId: dress.part("body"), face: "front", u: 0.5, v: 0.08, view: "front" },
    at: "2026-12-09T17:20:00+05:00",
  },
];

/* ---------------------------- Sign-off ---------------------------- */

const reviews: SeedReview[] = [
  {
    key: "r-cc-jacket-1",
    designKey: "d-cc-jacket",
    versionKey: "v-cc-jacket-4",
    baseVersionKey: "v-cc-jacket-1",
    title: "Look 02 — Jacket: sign-off",
    message: "Ready for sign-off: chalk bouclé, teal lining, a single terracotta lapel; studio light by Elena.",
    requestedByKey: P.nilufar,
    reviewerKeys: [P.akmal],
    at: "2026-12-07T10:00:00+05:00",
    decisions: [
      {
        key: "rd-cc-jacket-1",
        reviewerKey: P.akmal,
        reviewerRole: "art_director",
        decision: "approve",
        scores: [
          { criterionId: "c-tm-brand", score: 5, note: "Exactly TOLA: quiet, textured, one accent." },
          { criterionId: "c-tm-colour", score: 4, note: "Chalk and terracotta work; the teal lining could be a touch deeper." },
          { criterionId: "c-tm-capsule", score: 4, note: "Ties to the coat through the lapel." },
          { criterionId: "c-tm-wear", score: 5, note: "A jacket for every working day." },
          { criterionId: "c-tm-present", score: 4, note: "The studio light flatters the bouclé; add a back view." },
        ],
        summary:
          "Approved. Chalk bouclé with a single terracotta accent is the restraint we asked for, and the lapel ties it to the coat. Keep this light for the lookbook and add a back view.",
        at: "2026-12-08T15:30:00+05:00",
      },
    ],
  },
  {
    key: "r-cc-coat-1",
    designKey: "d-cc-coat",
    versionKey: "v-cc-coat-3",
    baseVersionKey: "v-cc-coat-1",
    title: "Look 01 — Coat: sign-off",
    message: "Terracotta shell with a sand collar and ochre lining. The fit note from the 4 December fitting is with TOLA's pattern maker.",
    requestedByKey: P.nilufar,
    reviewerKeys: [P.akmal],
    at: "2026-12-06T10:00:00+05:00",
    decisions: [
      {
        key: "rd-cc-coat-1",
        reviewerKey: P.akmal,
        reviewerRole: "art_director",
        decision: "request_changes",
        scores: [
          { criterionId: "c-tm-brand", score: 4, note: "TOLA's colour story, clearly." },
          { criterionId: "c-tm-colour", score: 3, note: "Terracotta is right; the sand collar and ochre lining pull in two directions." },
          { criterionId: "c-tm-capsule", score: 3, note: "At the neck it reads apart from the jacket and the dress." },
          { criterionId: "c-tm-wear", score: 4, note: "A real winter coat for our customer." },
          { criterionId: "c-tm-present", score: 3, note: "Flat atelier light; fine for now." },
        ],
        summary:
          "The terracotta is right for the capsule and it is TOLA. Two things before I sign. The sand collar cuts the line at the neck: from across a room the coat reads as two pieces. And the lining should come from the capsule's mosaic family rather than stand apart. Try a tonal collar and a teal lining, then send it back.",
        at: "2026-12-09T11:00:00+05:00",
      },
    ],
  },
];

export const concreteClay: SeedProject = {
  key: "p-concrete-clay",
  title: "Concrete & Clay — TOLA AW27",
  description:
    "Our answer to TOLA's Tashkent Modernism brief: a coat, a jacket and a dress in concrete sand, brick terracotta and mosaic teal. The city's 1970s facades, worn as cloth.",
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
  designs: [coatDesign, jacketDesign, dressDesign],
  notes,
  reviews,
};
