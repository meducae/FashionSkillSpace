/**
 * Completed projects that give the seeded people a believable, verifiable history (2025–2026).
 * Sevara: five verified projects for three houses (Second Life — selected; Courtyard Linen — shortlisted;
 * Knit Essentials — shortlisted; Atlas, recut — approved by an independent art director; plus a mentor verification).
 * Nilufar: her Ustaxona graduation project — approved by a freelance art director and verified by her mentor.
 * Jasur appears in Knit Essentials: his trouser versions were sent back with "the notes explain nothing".
 * OWNER: atelier-product.
 */
import { BRIEFS, SCHOOL_CRITERIA, STUDIO_CRITERIA } from "../briefs";
import { FABRIC } from "../library-ids";
import { P } from "../people";
import { COLOUR, garment } from "../state";
import type { SeedProject } from "../types";

const dress = garment("dress");
const shirt = garment("shirt");
const trousers = garment("trousers");

/* ------------------------------------------------------------------ */
/* Halde Mørk — Second Life (selected, April 2026)                    */
/* ------------------------------------------------------------------ */

const slDress1 = dress.start();
const slDress2 = dress.next(slDress1, {
  parts: {
    body: { material: FABRIC.velvet, color: COLOUR.aubergine },
    trim: { material: FABRIC.floralJacquard, color: COLOUR.oldGold },
  },
});
const slDress3 = dress.next(slDress2, { parts: { body: { sheen: 0.7, sheenColor: "#5a3f5c", roughness: 0.6 } } });
const slDress4 = dress.next(slDress3, {
  presentation: { environment: "evening", exposure: 0.85, background: COLOUR.eveningGround, camera: dress.camera("threeQuarterRight") },
});

const slTrousers1 = trousers.start();
const slTrousers2 = trousers.next(slTrousers1, {
  parts: {
    body: { material: FABRIC.woolCoating, color: COLOUR.bottleBlack },
  },
});
const slTrousers3 = trousers.next(slTrousers2, { parts: { button: { visible: false } } });
const slTrousers4 = trousers.next(slTrousers3, { parts: { body: { sheen: 0.15, roughness: 0.75 } } });

export const secondLife: SeedProject = {
  key: "p-second-life",
  title: "Second Life — Halde Mørk archive evening",
  description: "Two evening pieces from Halde Mørk's deadstock archive: an aubergine velvet dress and bottle-black evening trousers.",
  visibility: "public",
  status: "submitted",
  briefKey: BRIEFS.secondLife.key,
  ownerKey: P.sevara,
  createdAt: "2026-02-03T10:00:00+05:00",
  members: [
    { personKey: P.sevara, roles: ["designer"], joinedAt: "2026-02-03T10:00:00+05:00" },
    { personKey: P.zarina, roles: ["textile_specialist"], joinedAt: "2026-02-04T11:00:00+05:00" },
    { personKey: P.bekzod, roles: ["3d_artist"], joinedAt: "2026-02-04T12:00:00+05:00" },
    { personKey: P.elena, roles: ["photographer"], joinedAt: "2026-02-05T10:00:00+05:00" },
    { personKey: P.mads, roles: ["art_director"], joinedAt: "2026-02-06T14:00:00+05:00" },
  ],
  designs: [
    {
      key: "d-sl-dress",
      title: "Evening dress",
      category: "dress",
      garmentId: dress.id,
      createdByKey: P.bekzod,
      createdAt: "2026-02-08T12:00:00+05:00",
      alternatives: [
        { key: "a-sl-dress-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.bekzod, createdAt: "2026-02-08T12:00:00+05:00" },
      ],
      versions: [
        {
          key: "v-sl-dress-1",
          alternativeKey: "a-sl-dress-line",
          authorKey: P.bekzod,
          credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Placed the dress block on the dress form" }],
          note: "Halde Mørk's dress block on the form; scale checked.",
          origin: "import",
          state: slDress1,
          at: "2026-02-08T12:00:00+05:00",
        },
        {
          key: "v-sl-dress-2",
          alternativeKey: "a-sl-dress-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Body in aubergine velvet, trim in old-gold floral jacquard" }],
          note: "Aubergine velvet from the archive's deepest roll, and the one point of light the brief allows: an old-gold jacquard trim.",
          origin: "manual",
          state: slDress2,
          at: "2026-02-16T15:00:00+05:00",
        },
        {
          key: "v-sl-dress-3",
          alternativeKey: "a-sl-dress-line",
          authorKey: P.zarina,
          credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Velvet sheen and surface tuned" }],
          note: "Velvet only reads as velvet when the sheen catches at the edges. Raised the sheen with a plum sheen colour and roughened the base so it doesn't look like plastic.",
          origin: "manual",
          state: slDress3,
          at: "2026-02-20T11:00:00+05:00",
        },
        {
          key: "v-sl-dress-4",
          alternativeKey: "a-sl-dress-line",
          authorKey: P.elena,
          credits: [{ personKey: P.elena, role: "photographer", contribution: "Evening light and three-quarter camera" }],
          note: "Вечерний свет и экспозиция ниже: ворс бархата и жаккард читаются, фон уходит в темноту.",
          origin: "manual",
          state: slDress4,
          at: "2026-03-12T19:00:00+05:00",
        },
      ],
    },
    {
      key: "d-sl-trousers",
      title: "Evening trousers",
      category: "trousers",
      garmentId: trousers.id,
      createdByKey: P.bekzod,
      createdAt: "2026-02-08T12:30:00+05:00",
      alternatives: [
        { key: "a-sl-trousers-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.bekzod, createdAt: "2026-02-08T12:30:00+05:00" },
      ],
      versions: [
        {
          key: "v-sl-trousers-1",
          alternativeKey: "a-sl-trousers-line",
          authorKey: P.bekzod,
          credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Placed the trousers block on the dress form" }],
          note: "Halde Mørk's trousers block on the form; scale checked.",
          origin: "import",
          state: slTrousers1,
          at: "2026-02-08T12:30:00+05:00",
        },
        {
          key: "v-sl-trousers-2",
          alternativeKey: "a-sl-trousers-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Body in bottle-black coating wool" }],
          note: "Bottle-black coating wool is the archive's largest roll, so the trousers can go into production without buying cloth.",
          origin: "manual",
          state: slTrousers2,
          at: "2026-02-18T16:00:00+05:00",
        },
        {
          key: "v-sl-trousers-3",
          alternativeKey: "a-sl-trousers-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Concealed fastening: button hidden" }],
          note: "Hid the button. A concealed fastening keeps the evening line unbroken from waist to hem; the trousers close with hooks inside.",
          origin: "manual",
          state: slTrousers3,
          at: "2026-02-25T13:00:00+05:00",
        },
        {
          key: "v-sl-trousers-4",
          alternativeKey: "a-sl-trousers-line",
          authorKey: P.zarina,
          credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Coating-wool finish: matte with a faint brushed sheen" }],
          note: "Took the shine off the coating wool. The archive's bottle-black is matte with a faint brushed sheen, not satin-like.",
          origin: "manual",
          state: slTrousers4,
          at: "2026-03-05T10:00:00+05:00",
        },
      ],
    },
  ],
  notes: [
    {
      key: "n-sl-dress-lame",
      designKey: "d-sl-dress",
      versionKey: "v-sl-dress-2",
      kind: "note",
      authorKey: P.mads,
      body: "Keep the jacquard to the trim only. The brief says one point of light, and this is it.",
      anchor: { partId: dress.part("trim"), face: "front", u: 0.4884, v: 0.5075, inset: 0.0649, view: "front" },
      at: "2026-02-17T13:00:00+05:00",
      replies: [{ key: "n-sl-dress-lame-r1", authorKey: P.sevara, body: "Agreed. Trim only.", at: "2026-02-17T15:30:00+05:00" }],
      resolved: { byKey: P.sevara, at: "2026-02-17T15:31:00+05:00" },
    },
    {
      key: "n-sl-trousers-roll",
      designKey: "d-sl-trousers",
      versionKey: "v-sl-trousers-2",
      kind: "note",
      authorKey: P.zarina,
      body: "The archive list shows enough bottle-black coating wool for a production run of the trousers, so this choice does not block production.",
      anchor: null,
      at: "2026-02-19T10:00:00+05:00",
    },
  ],
  reviews: [
    {
      key: "r-sl-dress-1",
      designKey: "d-sl-dress",
      versionKey: "v-sl-dress-4",
      baseVersionKey: "v-sl-dress-1",
      title: "Evening dress: sign-off",
      message: "Archive velvet and jacquard only; evening light by Elena.",
      requestedByKey: P.sevara,
      reviewerKeys: [P.mads],
      at: "2026-03-20T10:00:00+05:00",
      decisions: [
        {
          key: "rd-sl-dress-1",
          reviewerKey: P.mads,
          reviewerRole: "art_director",
          decision: "approve",
          scores: [
            { criterionId: "c-sl-archive", score: 5, note: "Two archive cloths, both justified." },
            { criterionId: "c-sl-evening", score: 4, note: "Deep and intended." },
            { criterionId: "c-sl-house", score: 5, note: "One point of light, nothing more. That is us." },
            { criterionId: "c-sl-present", score: 5, note: "The best evening light we have seen on this brief." },
          ],
          summary:
            "Approved. Aubergine velvet with a single gold trim is exactly the restraint the archive asks for, and the sheen work makes the velvet believable.",
          at: "2026-03-28T14:00:00+05:00",
        },
      ],
    },
    {
      key: "r-sl-trousers-1",
      designKey: "d-sl-trousers",
      versionKey: "v-sl-trousers-4",
      baseVersionKey: "v-sl-trousers-1",
      title: "Evening trousers: sign-off",
      message: "Bottle-black coating wool, concealed fastening.",
      requestedByKey: P.sevara,
      reviewerKeys: [P.mads],
      at: "2026-03-21T10:00:00+05:00",
      decisions: [
        {
          key: "rd-sl-trousers-1",
          reviewerKey: P.mads,
          reviewerRole: "art_director",
          decision: "approve",
          scores: [
            { criterionId: "c-sl-archive", score: 5, note: "The largest roll, used well." },
            { criterionId: "c-sl-evening", score: 4, note: "Evening without trying too hard." },
            { criterionId: "c-sl-house", score: 4, note: "Restrained, as it should be." },
            { criterionId: "c-sl-present", score: 4, note: "Clear and honest." },
          ],
          summary: "Approved. The concealed fastening is the right call; the line stays clean from waist to hem. We would produce these trousers.",
          at: "2026-04-02T12:00:00+05:00",
        },
      ],
    },
  ],
  submission: {
    key: "s-second-life",
    submittedByKey: P.sevara,
    statement:
      "Two archive pieces: an aubergine velvet dress with one old-gold jacquard trim, and bottle-black coating-wool trousers with a concealed fastening. Every fabric is from the archive list; nothing is bought.",
    versionKeys: ["v-sl-dress-4", "v-sl-trousers-4"],
    at: "2026-04-05T17:00:00+05:00",
    decision: {
      status: "selected",
      byKey: P.freja,
      feedback:
        "Selected. The only entry that stayed strictly inside the archive list and still felt like an evening. We will produce the trousers in a run of 40 for AW26 and credit the team.",
      at: "2026-04-20T12:00:00+05:00",
    },
  },
  portfolio: [
    { personKey: P.sevara, designKey: "d-sl-trousers", versionKey: "v-sl-trousers-4", title: "Archive evening trousers", statement: "Bottle-black archive coating wool with a concealed fastening. Selected by Halde Mørk for production.", order: 1 },
    { personKey: P.sevara, designKey: "d-sl-dress", versionKey: "v-sl-dress-4", title: "Aubergine velvet dress", statement: "Archive velvet with a single old-gold trim.", order: 2 },
    { personKey: P.elena, designKey: "d-sl-dress", versionKey: "v-sl-dress-4", title: "Evening light: velvet dress", statement: "Свет для бархата: ворс и жаккард читаются в темноте.", order: 1 },
    { personKey: P.zarina, designKey: "d-sl-trousers", versionKey: "v-sl-trousers-4", title: "Matte archive coating wool", statement: "Finish tuned to the real archive cloth: matte with a faint brushed sheen.", order: 1 },
  ],
};

/* ------------------------------------------------------------------ */
/* TOLA — Courtyard Linen (shortlisted, June 2025)                     */
/* ------------------------------------------------------------------ */

const clShirt1 = shirt.start();
const clShirt2 = shirt.next(clShirt1, {
  parts: {
    body: { material: FABRIC.linen, color: COLOUR.courtyardWhite },
    collar: { material: FABRIC.linen, color: COLOUR.clay },
  },
});
const clShirt3 = shirt.next(clShirt2, { parts: { collar: { color: COLOUR.shade } } });
const clShirt4 = shirt.next(clShirt3, {
  addAccessories: [
    { slot: "sunglasses", id: "acc-sunglasses" },
    { slot: "bag", id: "acc-tote" },
  ],
});

const clTrousers1 = trousers.start();
const clTrousers2 = trousers.next(clTrousers1, { parts: { body: { material: FABRIC.linen, color: COLOUR.clay } } });
const clTrousers3 = trousers.next(clTrousers2, {
  parts: { body: { pattern: { scale: 1.2, rotation: 0, offset: [0, 0] }, roughness: 0.85 } },
});

export const courtyardLinen: SeedProject = {
  key: "p-courtyard-linen",
  title: "Courtyard Linen — TOLA SS26",
  description: "A linen shirt and trousers for a Tashkent summer, answering TOLA's Courtyard Linen brief.",
  visibility: "public",
  status: "submitted",
  briefKey: BRIEFS.courtyardLinen.key,
  ownerKey: P.sevara,
  createdAt: "2025-04-03T10:00:00+05:00",
  members: [
    { personKey: P.sevara, roles: ["designer"], joinedAt: "2025-04-03T10:00:00+05:00" },
    { personKey: P.zarina, roles: ["textile_specialist"], joinedAt: "2025-04-03T15:00:00+05:00" },
    { personKey: P.laylo, roles: ["stylist"], joinedAt: "2025-04-04T10:00:00+05:00" },
    { personKey: P.aziza, roles: ["model"], joinedAt: "2025-04-04T12:00:00+05:00" },
    { personKey: P.akmal, roles: ["art_director"], joinedAt: "2025-04-05T09:00:00+05:00" },
  ],
  designs: [
    {
      key: "d-cl-shirt",
      title: "Courtyard shirt",
      category: "shirt",
      garmentId: shirt.id,
      createdByKey: P.sevara,
      createdAt: "2025-04-05T10:00:00+05:00",
      alternatives: [
        { key: "a-cl-shirt-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.sevara, createdAt: "2025-04-05T10:00:00+05:00" },
      ],
      versions: [
        {
          key: "v-cl-shirt-1",
          alternativeKey: "a-cl-shirt-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Started the piece from TOLA's shirt block" }],
          note: "TOLA's shirt block on the dress form.",
          origin: "import",
          state: clShirt1,
          at: "2025-04-05T10:00:00+05:00",
        },
        {
          key: "v-cl-shirt-2",
          alternativeKey: "a-cl-shirt-line",
          authorKey: P.zarina,
          credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Body in courtyard-white linen; collar in clay linen" }],
          note: "Linen that is allowed to crease. The white is warm, a whitewashed wall in the afternoon; the clay collar is the ground.",
          origin: "manual",
          state: clShirt2,
          at: "2025-04-12T14:00:00+05:00",
        },
        {
          key: "v-cl-shirt-3",
          alternativeKey: "a-cl-shirt-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Collar from clay to vine shade" }],
          note: "Clay against white looked like a uniform. The vine-shade collar is cooler than the air, which is what the brief asks for.",
          origin: "manual",
          state: clShirt3,
          at: "2025-04-20T16:00:00+05:00",
        },
        {
          key: "v-cl-shirt-4",
          alternativeKey: "a-cl-shirt-line",
          authorKey: P.laylo,
          credits: [{ personKey: P.laylo, role: "stylist", contribution: "Styled with sunglasses and a tote" }],
          note: "Солнцезащитные очки и тоут: рубашка для работы, которая выдерживает сорок градусов.",
          origin: "manual",
          state: clShirt4,
          at: "2025-05-02T11:00:00+05:00",
        },
      ],
    },
    {
      key: "d-cl-trousers",
      title: "Courtyard trousers",
      category: "trousers",
      garmentId: trousers.id,
      createdByKey: P.sevara,
      createdAt: "2025-04-05T10:30:00+05:00",
      alternatives: [
        { key: "a-cl-trousers-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.sevara, createdAt: "2025-04-05T10:30:00+05:00" },
      ],
      versions: [
        {
          key: "v-cl-trousers-1",
          alternativeKey: "a-cl-trousers-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Started the piece from TOLA's trousers block" }],
          note: "TOLA's trousers block on the dress form.",
          origin: "import",
          state: clTrousers1,
          at: "2025-04-05T10:30:00+05:00",
        },
        {
          key: "v-cl-trousers-2",
          alternativeKey: "a-cl-trousers-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Body in clay linen" }],
          note: "Clay linen grounds the white shirt: the courtyard floor under the wall.",
          origin: "manual",
          state: clTrousers2,
          at: "2025-04-14T13:00:00+05:00",
        },
        {
          key: "v-cl-trousers-3",
          alternativeKey: "a-cl-trousers-line",
          authorKey: P.zarina,
          credits: [{ personKey: P.zarina, role: "textile_specialist", contribution: "Linen slub scale and a drier finish" }],
          note: "Scaled the linen slub up to 1.2 and dried the finish: at 1.0 it reads like cotton.",
          origin: "manual",
          state: clTrousers3,
          at: "2025-04-28T10:00:00+05:00",
        },
      ],
    },
  ],
  notes: [
    {
      key: "n-cl-trousers-fit",
      designKey: "d-cl-trousers",
      versionKey: "v-cl-trousers-2",
      kind: "fit",
      authorKey: P.aziza,
      body: "Kiyib koʻrishda belbogʻ orqada ochilib qoldi: konstruktor orqa choki boʻylab 1,5 sm toraytirsin.",
      anchor: { partId: trousers.part("body"), face: "back", u: 0.4919, v: 0.9625, inset: 0.0956, view: "back" },
      at: "2025-04-25T16:00:00+05:00",
      replies: [
        { key: "n-cl-trousers-fit-r1", authorKey: P.sevara, body: "Sent to TOLA's pattern maker: taken in by 1.5 cm on the toile.", at: "2025-04-26T10:00:00+05:00" },
      ],
      resolved: { byKey: P.sevara, at: "2025-04-26T10:01:00+05:00" },
    },
  ],
  reviews: [
    {
      key: "r-cl-shirt-1",
      designKey: "d-cl-shirt",
      versionKey: "v-cl-shirt-4",
      baseVersionKey: "v-cl-shirt-1",
      title: "Courtyard shirt: sign-off",
      message: "Courtyard-white linen, vine-shade collar, styled for work.",
      requestedByKey: P.sevara,
      reviewerKeys: [P.akmal],
      at: "2025-05-10T10:00:00+05:00",
      decisions: [
        {
          key: "rd-cl-shirt-1",
          reviewerKey: P.akmal,
          reviewerRole: "art_director",
          decision: "approve",
          scores: [
            { criterionId: "c-cl-brand", score: 5, note: "TOLA in summer." },
            { criterionId: "c-cl-heat", score: 5, note: "Linen, loose, light." },
            { criterionId: "c-cl-colour", score: 4, note: "The collar is the right cool note." },
            { criterionId: "c-cl-present", score: 4, note: "Honest, creases included." },
          ],
          summary: "Approved. Linen that creases honestly and a collar cooler than the air. This is TOLA in summer.",
          at: "2025-05-20T15:00:00+05:00",
        },
      ],
    },
    {
      key: "r-cl-trousers-1",
      designKey: "d-cl-trousers",
      versionKey: "v-cl-trousers-3",
      baseVersionKey: "v-cl-trousers-1",
      title: "Courtyard trousers: sign-off",
      message: "Clay linen with a drier finish.",
      requestedByKey: P.sevara,
      reviewerKeys: [P.akmal],
      at: "2025-05-10T10:05:00+05:00",
      decisions: [
        {
          key: "rd-cl-trousers-1",
          reviewerKey: P.akmal,
          reviewerRole: "art_director",
          decision: "approve",
          scores: [
            { criterionId: "c-cl-brand", score: 4, note: "On brand." },
            { criterionId: "c-cl-heat", score: 5, note: "Right cloth for July." },
            { criterionId: "c-cl-colour", score: 4, note: "Clay is safe." },
            { criterionId: "c-cl-present", score: 3, note: "Needs a back view." },
          ],
          summary: "Approved, with a note for the lookbook: the trousers are right, but they need a stronger reason to exist next to the shirt. Clay is safe.",
          at: "2025-05-22T12:00:00+05:00",
        },
      ],
    },
  ],
  submission: {
    key: "s-courtyard-linen",
    submittedByKey: P.sevara,
    statement: "A courtyard-white linen shirt with a vine-shade collar and clay linen trousers: cooler than the air, creased on purpose.",
    versionKeys: ["v-cl-shirt-4", "v-cl-trousers-3"],
    at: "2025-05-28T17:00:00+05:00",
    decision: {
      status: "shortlisted",
      byKey: P.dildora,
      feedback:
        "Shortlisted. The shirt is TOLA; the trousers need a stronger reason to exist next to it. We are producing another team's pair this season, and we want to work with you again.",
      at: "2025-06-10T12:00:00+05:00",
    },
  },
  portfolio: [
    { personKey: P.sevara, designKey: "d-cl-shirt", versionKey: "v-cl-shirt-4", title: "Courtyard linen shirt", statement: "Courtyard-white linen with a vine-shade collar. Shortlisted by TOLA.", order: 3 },
  ],
};

/* ------------------------------------------------------------------ */
/* Chinor Knit — Knit Essentials (shortlisted, October 2025)           */
/* ------------------------------------------------------------------ */

const kePolo1 = shirt.start();
const kePolo2 = shirt.next(kePolo1, {
  parts: {
    body: { material: FABRIC.jersey, color: COLOUR.olive },
    collar: { material: FABRIC.jersey, color: COLOUR.milk },
  },
});
const kePolo3 = shirt.next(kePolo2, { parts: { body: { roughness: 0.82, sheen: 0.2 } } });
const kePolo4 = shirt.next(kePolo3, { addAccessories: [{ slot: "bag", id: "acc-tote" }] });

const keTrousers1 = trousers.start();
const keTrousers2 = trousers.next(keTrousers1, { parts: { body: { material: FABRIC.jersey, color: COLOUR.graphite } } });
const keTrousers3 = trousers.next(keTrousers2, { parts: { body: { color: "#454540" } } });
const keTrousers4 = trousers.next(keTrousers3, { parts: { body: { roughness: 0.7 } } });

export const knitEssentials: SeedProject = {
  key: "p-knit-essentials",
  title: "Базовый трикотаж — Chinor SS26",
  description: "Поло и брюки из джерси для первой собственной линии Chinor Knit.",
  visibility: "public",
  status: "submitted",
  briefKey: BRIEFS.knitEssentials.key,
  ownerKey: P.sevara,
  createdAt: "2025-07-15T10:00:00+05:00",
  members: [
    { personKey: P.sevara, roles: ["designer"], joinedAt: "2025-07-15T10:00:00+05:00" },
    { personKey: P.bekzod, roles: ["3d_artist"], joinedAt: "2025-07-15T14:00:00+05:00" },
    { personKey: P.jasur, roles: ["3d_artist"], joinedAt: "2025-07-15T22:30:00+05:00" },
    { personKey: P.laylo, roles: ["stylist"], joinedAt: "2025-07-16T10:00:00+05:00" },
    { personKey: P.otabek, roles: ["brand_rep"], joinedAt: "2025-07-16T12:00:00+05:00" },
  ],
  designs: [
    {
      key: "d-ke-polo",
      title: "Поло",
      category: "shirt",
      garmentId: shirt.id,
      createdByKey: P.bekzod,
      createdAt: "2025-07-18T10:00:00+05:00",
      alternatives: [
        { key: "a-ke-polo-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.bekzod, createdAt: "2025-07-18T10:00:00+05:00" },
      ],
      versions: [
        {
          key: "v-ke-polo-1",
          alternativeKey: "a-ke-polo-line",
          authorKey: P.bekzod,
          credits: [{ personKey: P.bekzod, role: "3d_artist", contribution: "Базовая модель на манекене" }],
          note: "Базовая модель поло на манекене, масштаб проверен.",
          origin: "import",
          state: kePolo1,
          at: "2025-07-18T10:00:00+05:00",
        },
        {
          key: "v-ke-polo-2",
          alternativeKey: "a-ke-polo-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Оливковый джерси, молочный воротник" }],
          note: "Оливковый джерси и молочный воротник: одна контрастная деталь, как просит бриф.",
          origin: "manual",
          state: kePolo2,
          at: "2025-07-25T15:00:00+05:00",
        },
        {
          key: "v-ke-polo-3",
          alternativeKey: "a-ke-polo-line",
          authorKey: P.jasur,
          credits: [{ personKey: P.jasur, role: "3d_artist", contribution: "Матовая фактура джерси" }],
          note: "Сделал джерси матовее, теперь не блестит.",
          origin: "manual",
          state: kePolo3,
          at: "2025-07-29T23:40:00+05:00",
        },
        {
          key: "v-ke-polo-4",
          alternativeKey: "a-ke-polo-line",
          authorKey: P.laylo,
          credits: [{ personKey: P.laylo, role: "stylist", contribution: "Образ с сумкой-тоут" }],
          note: "Тоут в спокойном тоне: поло можно носить в офис.",
          origin: "manual",
          state: kePolo4,
          at: "2025-08-12T12:00:00+05:00",
        },
      ],
    },
    {
      key: "d-ke-trousers",
      title: "Брюки",
      category: "trousers",
      garmentId: trousers.id,
      createdByKey: P.jasur,
      createdAt: "2025-07-18T11:00:00+05:00",
      alternatives: [
        { key: "a-ke-trousers-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.jasur, createdAt: "2025-07-18T11:00:00+05:00" },
      ],
      versions: [
        {
          key: "v-ke-trousers-1",
          alternativeKey: "a-ke-trousers-line",
          authorKey: P.jasur,
          credits: [{ personKey: P.jasur, role: "3d_artist", contribution: "Базовая модель" }],
          note: "Базовая модель брюк.",
          origin: "import",
          state: keTrousers1,
          at: "2025-07-18T11:00:00+05:00",
        },
        {
          key: "v-ke-trousers-2",
          alternativeKey: "a-ke-trousers-line",
          authorKey: P.jasur,
          credits: [{ personKey: P.jasur, role: "3d_artist", contribution: "Цвет" }],
          note: "Графит.",
          origin: "manual",
          state: keTrousers2,
          at: "2025-07-30T01:15:00+05:00",
        },
        {
          key: "v-ke-trousers-3",
          alternativeKey: "a-ke-trousers-line",
          authorKey: P.jasur,
          credits: [{ personKey: P.jasur, role: "3d_artist", contribution: "Цвет" }],
          note: "Чуть светлее.",
          origin: "manual",
          state: keTrousers3,
          at: "2025-08-03T22:50:00+05:00",
        },
        {
          key: "v-ke-trousers-4",
          alternativeKey: "a-ke-trousers-line",
          authorKey: P.jasur,
          credits: [{ personKey: P.jasur, role: "3d_artist", contribution: "Фактура" }],
          note: "Фактура.",
          origin: "manual",
          state: keTrousers4,
          at: "2025-08-09T23:30:00+05:00",
        },
      ],
    },
  ],
  notes: [],
  reviews: [
    {
      key: "r-ke-polo-1",
      designKey: "d-ke-polo",
      versionKey: "v-ke-polo-4",
      baseVersionKey: "v-ke-polo-1",
      title: "Поло: утверждение",
      message: "Олива и молочный воротник, матовый джерси, образ для офиса.",
      requestedByKey: P.sevara,
      reviewerKeys: [P.otabek],
      at: "2025-09-15T10:00:00+05:00",
      decisions: [
        {
          key: "rd-ke-polo-1",
          reviewerKey: P.otabek,
          reviewerRole: "brand_rep",
          decision: "approve",
          scores: [
            { criterionId: "c-ke-commercial", score: 5, note: "Такое поло продаётся." },
            { criterionId: "c-ke-knit", score: 4, note: "Фактура читается, джерси плотный." },
            { criterionId: "c-ke-colour", score: 4, note: "Олива и молоко: спокойно и узнаваемо." },
            { criterionId: "c-ke-present", score: 4, note: "Годится для карточки товара." },
          ],
          summary: "Утверждаю. Оливковый трикотаж с молочным воротником — коммерчески сильная пара для нашей марки. Берём в разработку образцов.",
          at: "2025-09-20T16:00:00+05:00",
        },
      ],
    },
    {
      key: "r-ke-trousers-1",
      designKey: "d-ke-trousers",
      versionKey: "v-ke-trousers-4",
      baseVersionKey: "v-ke-trousers-1",
      title: "Брюки: утверждение",
      message: "Брюки из джерси к поло.",
      requestedByKey: P.sevara,
      reviewerKeys: [P.otabek],
      at: "2025-09-15T10:10:00+05:00",
      decisions: [
        {
          key: "rd-ke-trousers-1",
          reviewerKey: P.otabek,
          reviewerRole: "brand_rep",
          decision: "request_changes",
          scores: [
            { criterionId: "c-ke-commercial", score: 3, note: "Неясно, кому это продавать." },
            { criterionId: "c-ke-knit", score: 3, note: "Фактура без идеи." },
            { criterionId: "c-ke-colour", score: 2, note: "Слишком близко к оливе и без характера." },
            { criterionId: "c-ke-present", score: 3, note: "Подача стандартная." },
          ],
          summary:
            "Цвет потерялся рядом с поло: слишком близко к оливе и без характера. Нужен либо контраст, либо осознанный тон в тон. И пояснения к версиям ничего не объясняют.",
          at: "2025-09-20T16:20:00+05:00",
        },
      ],
    },
  ],
  submission: {
    key: "s-knit-essentials",
    submittedByKey: P.sevara,
    statement: "Поло из оливкового джерси с молочным воротником. Брюки не отправляем: они не готовы.",
    versionKeys: ["v-ke-polo-4"],
    at: "2025-09-28T17:00:00+05:00",
    decision: {
      status: "shortlisted",
      byKey: P.otabek,
      feedback: "В шорт-листе. Поло берём в разработку образцов на весну-лето 2026.",
      at: "2025-10-10T12:00:00+05:00",
    },
  },
  portfolio: [
    { personKey: P.sevara, designKey: "d-ke-polo", versionKey: "v-ke-polo-4", title: "Chinor knit polo", statement: "Olive jersey with a milk collar; shortlisted by Chinor Knit for sampling.", order: 4 },
    // Jasur's one curated piece: the only house-verified work among his 94 versions (his finish is V3 in this line).
    { personKey: P.jasur, designKey: "d-ke-polo", versionKey: "v-ke-polo-4", title: "Chinor polo: matte jersey finish", statement: "My part was the finish: I took the shine off the olive jersey. Bekzod built the base, Sevara chose the olive and the milk collar, Laylo styled it. Chinor Knit approved this version and shortlisted it.", order: 1 },
  ],
};

/* ------------------------------------------------------------------ */
/* Sevara — Atlas, recut (self-initiated, December 2025)              */
/* ------------------------------------------------------------------ */

const arShirt1 = shirt.start();
const arShirt2 = shirt.next(arShirt1, {
  parts: {
    body: { material: FABRIC.crepeSatin, color: COLOUR.pomegranate },
    buttons: { color: COLOUR.saffron },
  },
});
const arShirt3 = shirt.next(arShirt2, { parts: { collar: { material: FABRIC.velvet, color: COLOUR.black } } });
const arShirt4 = shirt.next(arShirt3, {
  presentation: { environment: "evening", exposure: 0.9, background: COLOUR.black, camera: shirt.camera("threeQuarterLeft") },
});

export const atlasRecut: SeedProject = {
  key: "p-atlas-recut",
  title: "Atlas, recut",
  description: "A shirt that takes the colours of khan-atlas silk without its pattern: pomegranate, saffron and a black velvet collar.",
  visibility: "public",
  status: "archived",
  briefKey: null,
  ownerKey: P.sevara,
  createdAt: "2025-11-10T12:00:00+05:00",
  members: [
    { personKey: P.sevara, roles: ["designer"], joinedAt: "2025-11-10T12:00:00+05:00" },
    { personKey: P.timur, roles: ["art_director"], joinedAt: "2025-11-12T10:00:00+05:00" },
  ],
  designs: [
    {
      key: "d-ar-shirt",
      title: "Atlas shirt",
      category: "shirt",
      garmentId: shirt.id,
      createdByKey: P.sevara,
      createdAt: "2025-11-10T12:00:00+05:00",
      alternatives: [
        { key: "a-ar-shirt-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.sevara, createdAt: "2025-11-10T12:00:00+05:00" },
      ],
      versions: [
        {
          key: "v-ar-shirt-1",
          alternativeKey: "a-ar-shirt-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Started from the shirt block" }],
          note: "Shirt block on the dress form.",
          origin: "import",
          state: arShirt1,
          at: "2025-11-10T12:00:00+05:00",
        },
        {
          key: "v-ar-shirt-2",
          alternativeKey: "a-ar-shirt-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Pomegranate satin body; saffron buttons" }],
          note: "Khan-atlas is woven silk ikat and the library has none, so a plain pomegranate satin stands in for its colour. Saffron buttons carry the second colour of the atlas I grew up with.",
          origin: "manual",
          state: arShirt2,
          at: "2025-11-14T18:00:00+05:00",
        },
        {
          key: "v-ar-shirt-3",
          alternativeKey: "a-ar-shirt-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Black velvet collar" }],
          note: "A black velvet collar, like the trim on old chapans. It frames the satin and stops it looking like pyjamas.",
          origin: "manual",
          state: arShirt3,
          at: "2025-11-20T17:30:00+05:00",
        },
        {
          key: "v-ar-shirt-4",
          alternativeKey: "a-ar-shirt-line",
          authorKey: P.sevara,
          credits: [{ personKey: P.sevara, role: "designer", contribution: "Evening presentation" }],
          note: "Evening light: satin needs a dark room to show its depth.",
          origin: "manual",
          state: arShirt4,
          at: "2025-11-28T20:00:00+05:00",
        },
      ],
    },
  ],
  notes: [],
  reviews: [
    {
      key: "r-ar-shirt-1",
      designKey: "d-ar-shirt",
      versionKey: "v-ar-shirt-4",
      baseVersionKey: "v-ar-shirt-1",
      title: "Atlas shirt: review",
      message: "Timur, could you review this before I show it to houses?",
      requestedByKey: P.sevara,
      reviewerKeys: [P.timur],
      criteria: STUDIO_CRITERIA,
      at: "2025-12-01T10:00:00+05:00",
      decisions: [
        {
          key: "rd-ar-shirt-1",
          reviewerKey: P.timur,
          reviewerRole: "art_director",
          decision: "approve",
          scores: [
            { criterionId: "c-st-idea", score: 5, note: "Цвет атласа без атласного клише." },
            { criterionId: "c-st-colour", score: 4, note: "Гранат и шафран уверенные." },
            { criterionId: "c-st-craft", score: 4, note: "Бархатный воротник точный." },
            { criterionId: "c-st-present", score: 4, note: "Хороший вечерний свет." },
          ],
          summary: "Утверждаю. Цвет атласа без атласного клише: гранат и шафран уверенные, бархатный воротник точный. Это можно показывать домам моды.",
          at: "2025-12-15T13:00:00+05:00",
        },
      ],
    },
  ],
  portfolio: [
    { personKey: P.sevara, designKey: "d-ar-shirt", versionKey: "v-ar-shirt-4", title: "Atlas, recut", statement: "The colours of khan-atlas without its pattern: pomegranate satin, saffron buttons, black velvet collar.", order: 5 },
  ],
};

/* ------------------------------------------------------------------ */
/* Nilufar — Ustaxona graduation overshirt (June 2026)                      */
/* ------------------------------------------------------------------ */

const uxShirt1 = shirt.start();
const uxShirt2 = shirt.next(uxShirt1, {
  parts: {
    body: { material: FABRIC.woolBoucle, color: COLOUR.slateBlue },
    buttons: { color: COLOUR.saffron },
  },
});
const uxShirt3 = shirt.next(uxShirt2, { parts: { collar: { visible: false } } });

export const ustaxonaCapstone: SeedProject = {
  key: "p-ustaxona-capstone",
  title: "Bitiruv ishi: chopon chizigʻidagi ustki koʻylak",
  description: "Ustaxona bitiruv loyihasi: yoqasiz, toʻgʻri chiziqli ustki koʻylak, shifer-koʻk bukle va zaʼfaron tugmalar.",
  visibility: "public",
  status: "archived",
  briefKey: null,
  ownerKey: P.nilufar,
  createdAt: "2026-05-14T10:00:00+05:00",
  members: [
    { personKey: P.nilufar, roles: ["designer"], joinedAt: "2026-05-14T10:00:00+05:00" },
    { personKey: P.gulchehra, roles: ["mentor"], joinedAt: "2026-05-15T09:00:00+05:00" },
    { personKey: P.aziza, roles: ["model"], joinedAt: "2026-05-16T12:00:00+05:00" },
    { personKey: P.timur, roles: ["art_director"], joinedAt: "2026-05-20T10:00:00+05:00" },
  ],
  designs: [
    {
      key: "d-ux-shirt",
      title: "Bitiruv koʻylagi",
      category: "shirt",
      garmentId: shirt.id,
      createdByKey: P.nilufar,
      createdAt: "2026-05-15T10:00:00+05:00",
      alternatives: [
        { key: "a-ux-shirt-line", name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.nilufar, createdAt: "2026-05-15T10:00:00+05:00" },
      ],
      versions: [
        {
          key: "v-ux-shirt-1",
          alternativeKey: "a-ux-shirt-line",
          authorKey: P.nilufar,
          credits: [{ personKey: P.nilufar, role: "designer", contribution: "Koʻylak bloki manekenga joylandi" }],
          note: "Koʻylak bloki manekenda, masshtab tekshirildi.",
          origin: "import",
          state: uxShirt1,
          at: "2026-05-15T10:00:00+05:00",
        },
        {
          key: "v-ux-shirt-2",
          alternativeKey: "a-ux-shirt-line",
          authorKey: P.nilufar,
          credits: [{ personKey: P.nilufar, role: "designer", contribution: "Asosiy mato shifer-koʻk bukle, tugmalar zaʼfaron" }],
          note: "Shifer-koʻk bukle va zaʼfaron tugmalar: bobomning eski choponidagi ranglar.",
          origin: "manual",
          state: uxShirt2,
          at: "2026-05-22T16:00:00+05:00",
        },
        {
          key: "v-ux-shirt-3",
          alternativeKey: "a-ux-shirt-line",
          authorKey: P.nilufar,
          credits: [{ personKey: P.nilufar, role: "designer", contribution: "Yoqa olib tashlandi" }],
          note: "Yoqani olib tashladim: chopon kabi toʻgʻri, yoqasiz chiziq qoldi.",
          origin: "manual",
          state: uxShirt3,
          at: "2026-06-02T18:30:00+05:00",
        },
      ],
    },
  ],
  notes: [
    {
      key: "n-ux-shirt-fit",
      designKey: "d-ux-shirt",
      versionKey: "v-ux-shirt-3",
      kind: "fit",
      authorKey: P.aziza,
      body: "Yoqasiz variantda maketning boʻyin chizigʻi orqada 2 sm koʻtarilib qoldi.",
      anchor: { partId: shirt.part("body"), face: "back", u: 0.499, v: 0.9309, inset: 0.1585, view: "back" },
      at: "2026-06-05T15:00:00+05:00",
      replies: [{ key: "n-ux-shirt-fit-r1", authorKey: P.nilufar, body: "Konstruktor bilan birga 2 sm tushirdik, rahmat!", at: "2026-06-06T10:00:00+05:00" }],
      resolved: { byKey: P.nilufar, at: "2026-06-06T10:01:00+05:00" },
    },
    {
      key: "n-ux-shirt-mentor",
      designKey: "d-ux-shirt",
      versionKey: "v-ux-shirt-3",
      kind: "note",
      authorKey: P.gulchehra,
      body: "Gʻoya kuchli. Bukle naqshi juda mayda koʻrinyapti: masshtabni kattalashtir, aks holda uzoqdan shovqinga aylanadi.",
      anchor: { partId: shirt.part("body"), face: "front", u: 0.5367, v: 0.4503, inset: 0.0971, view: "front" },
      at: "2026-06-07T11:00:00+05:00",
    },
  ],
  reviews: [
    {
      key: "r-ux-shirt-1",
      designKey: "d-ux-shirt",
      versionKey: "v-ux-shirt-3",
      baseVersionKey: "v-ux-shirt-1",
      title: "Bitiruv koʻylagi: koʻrik",
      message: "Bitiruv koʻrigi uchun soʻnggi versiya.",
      requestedByKey: P.nilufar,
      reviewerKeys: [P.timur],
      criteria: SCHOOL_CRITERIA,
      at: "2026-06-08T10:00:00+05:00",
      decisions: [
        {
          key: "rd-ux-shirt-1",
          reviewerKey: P.timur,
          reviewerRole: "art_director",
          decision: "approve",
          scores: [
            { criterionId: "c-ux-idea", score: 4, note: "The collarless chapan line is a real idea." },
            { criterionId: "c-ux-colour", score: 4, note: "Slate and saffron are a confident pair." },
            { criterionId: "c-ux-craft", score: 3, note: "The bouclé scale is too small; it turns to noise." },
            { criterionId: "c-ux-present", score: 3, note: "Flat light; show the back." },
          ],
          summary:
            "Approved. The chapan line without the collar is a real idea, and slate with saffron is confident. Craft and presentation are still student-level: scale the bouclé up and light it properly.",
          at: "2026-06-12T14:00:00+05:00",
        },
      ],
    },
  ],
  portfolio: [
    { personKey: P.nilufar, designKey: "d-ux-shirt", versionKey: "v-ux-shirt-3", title: "Graduate overshirt: the chapan line", statement: "A collarless overshirt on the chapan's straight line, in slate-blue bouclé with saffron buttons.", order: 1 },
  ],
};

export const historyProjects: SeedProject[] = [courtyardLinen, knitEssentials, atlasRecut, secondLife, ustaxonaCapstone];
