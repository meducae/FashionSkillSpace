/**
 * The contrast persona's volume: Jasur saves many small versions and short notes across many projects,
 * mostly late at night, and asks almost no one to review them. Generated deterministically (no randomness),
 * every note describes the change it belongs to. The point the Folio must make: about ninety saved versions and
 * a hundred notes are recorded and shown, but they count for nothing; a weak approval from a peer art director and
 * a fair share of one shortlisted team piece are all the verified evidence he has.
 * OWNER: atelier-product.
 */
import type { PartOverride } from "@/contracts/design-state";
import { STUDIO_CRITERIA } from "../briefs";
import { FABRIC, type GarmentSlot } from "../library-ids";
import { P } from "../people";
import { garment, type GarmentBuilder, type PartKey } from "../state";
import type { SeedDesign, SeedDesignState, SeedNote, SeedProject, SeedReview, SeedVersion } from "../types";

const TINTS = ["#2d2f33", "#3b3f45", "#4a4f57", "#5b4a3f", "#6a5444", "#2f3b45", "#3e4a3a", "#55452f", "#262a2e"];
const FABRICS = [FABRIC.nylonTechnical, FABRIC.denim, FABRIC.jersey, FABRIC.leatherSmooth, FABRIC.suede];
const SHORT_NOTES = [
  "Shunisi yaxshiroqmi?",
  "Better?",
  "Yana bir variant.",
  "Final?",
  "Test.",
  "Qaytardim.",
  "More contrast.",
  "Tonight one more.",
];

/** Main part per garment: the one Jasur keeps changing. */
const MAIN_PART: Record<GarmentSlot, string> = {
  coat: "shell",
  jacket: "shell",
  dress: "body",
  shirt: "body",
  trousers: "body",
};

function step(i: number): { set: PartOverride; note: string } {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  switch (i % 5) {
    case 0: {
      const color = TINTS[(i * 7) % TINTS.length]!;
      return { set: { color }, note: `Colour ${color}.` };
    }
    case 1: {
      const roughness = round2(0.45 + ((i * 13) % 45) / 100);
      return { set: { roughness }, note: `Roughness ${roughness}.` };
    }
    case 2: {
      const sheen = round2(0.1 + ((i * 11) % 50) / 100);
      return { set: { sheen }, note: `Sheen ${sheen}.` };
    }
    case 3: {
      const scale = round2(0.8 + ((i * 17) % 80) / 100);
      return { set: { pattern: { scale, rotation: 0, offset: [0, 0] } }, note: `Scale ${scale}.` };
    }
    default: {
      const material = FABRICS[(i * 3) % FABRICS.length]!;
      return { set: { material }, note: "Swapped the fabric." };
    }
  }
}

/** Late-night timestamps: day `day` of the series, between 21:30 and 02:00 Tashkent time. */
function nightAt(startIso: string, index: number): string {
  const start = Date.parse(startIso);
  const day = index + Math.floor(index / 3); // irregular rhythm, strictly increasing
  const minutes = 21 * 60 + 30 + ((index * 37) % 270); // 21:30 → 02:00 (next day), so still increasing
  const at = new Date(start + day * 86_400_000 + minutes * 60_000);
  // Express in +05:00
  const local = new Date(at.getTime() + 5 * 3_600_000);
  return `${local.toISOString().slice(0, 19)}+05:00`;
}

interface SeriesSpec<G extends GarmentSlot> {
  key: string;
  title: string;
  category: string;
  builder: GarmentBuilder<G>;
  count: number;
  startsAt: string;
  seed: number;
}

function series<G extends GarmentSlot>(spec: SeriesSpec<G>): { design: SeedDesign; notes: SeedNote[] } {
  const altKey = `a-${spec.key.slice(2)}-line`;
  const part = MAIN_PART[spec.builder.slot] as PartKey<G>;
  const versions: SeedVersion[] = [];
  const notes: SeedNote[] = [];
  let state: SeedDesignState = spec.builder.start();
  for (let n = 1; n <= spec.count; n++) {
    const at = nightAt(spec.startsAt, n - 1);
    let note = "Base.";
    if (n > 1) {
      // Skip steps that would repeat a value already set (a version must change something).
      let k = spec.seed + n;
      let s = step(k);
      let next = spec.builder.next(state, { parts: { [part]: s.set } as Partial<Record<PartKey<G>, PartOverride>> });
      for (let guard = 0; JSON.stringify(next.parts) === JSON.stringify(state.parts) && guard < 25; guard++) {
        k += 7;
        s = step(k);
        next = spec.builder.next(state, { parts: { [part]: s.set } as Partial<Record<PartKey<G>, PartOverride>> });
      }
      state = next;
      note = s.note;
    }
    const versionKey = `v-${spec.key.slice(2)}-${n}`;
    versions.push({
      key: versionKey,
      alternativeKey: altKey,
      authorKey: P.jasur,
      credits: [{ personKey: P.jasur, role: "3d_artist", contribution: n === 1 ? "Base garment" : note }],
      note,
      origin: n === 1 ? "import" : "manual",
      state,
      at,
    });
    if (n > 1) {
      notes.push({
        key: `n-${spec.key.slice(2)}-${n}`,
        designKey: spec.key,
        versionKey,
        kind: "note",
        authorKey: P.jasur,
        body: SHORT_NOTES[(spec.seed + n) % SHORT_NOTES.length]!,
        anchor: null,
        at: nightAt(spec.startsAt, n - 1).replace(/:00\+05:00$/, ":30+05:00"),
      });
      if ((spec.seed + n) % 3 === 0) {
        notes.push({
          key: `n-${spec.key.slice(2)}-${n}-b`,
          designKey: spec.key,
          versionKey,
          kind: "note",
          authorKey: P.jasur,
          body: "Masshtabni yana oʻzgartirib koʻraman.",
          anchor: null,
          at: nightAt(spec.startsAt, n - 1).replace(/:00\+05:00$/, ":45+05:00"),
        });
      }
    }
  }
  return {
    design: {
      key: spec.key,
      title: spec.title,
      category: spec.category,
      garmentId: spec.builder.id,
      createdByKey: P.jasur,
      createdAt: versions[0]!.at,
      alternatives: [
        { key: altKey, name: "Line", kind: "main", forkedFromVersionKey: null, createdByKey: P.jasur, createdAt: versions[0]!.at },
      ],
      versions,
    },
    notes,
  };
}

function soloProject(
  key: string,
  title: string,
  description: string,
  visibility: SeedProject["visibility"],
  createdAt: string,
  specs: SeriesSpec<GarmentSlot>[],
  extra: { reviews?: SeedReview[]; roles?: SeedProject["members"][number]["roles"]; members?: SeedProject["members"] } = {},
): SeedProject {
  const built = specs.map(series);
  return {
    key,
    title,
    description,
    visibility,
    status: "active",
    briefKey: null,
    ownerKey: P.jasur,
    createdAt,
    members: [
      { personKey: P.jasur, roles: extra.roles ?? ["3d_artist", "designer"], joinedAt: createdAt },
      ...(extra.members ?? []),
    ],
    designs: built.map((b) => b.design),
    notes: built.flatMap((b) => b.notes),
    reviews: extra.reviews ?? [],
  };
}

const coat = garment("coat");
const jacket = garment("jacket");
const dress = garment("dress");
const shirt = garment("shirt");
const trousers = garment("trousers");

/* A solo project nobody else reviewed. (Self-approval is refused by the server, so it is not seeded;
   the demo can show the refusal live.) */
const materialStudies = soloProject(
  "p-js-material-studies",
  "Material studies",
  "Fabric and finish tests on library garments.",
  "public",
  "2026-01-12T20:00:00+05:00",
  [
    { key: "d-js-ms-coat", title: "Coat — finishes", category: "coat", builder: coat, count: 8, startsAt: "2026-01-12T00:00:00+05:00", seed: 1 },
    { key: "d-js-ms-jacket", title: "Jacket — finishes", category: "jacket", builder: jacket, count: 7, startsAt: "2026-01-20T00:00:00+05:00", seed: 2 },
    { key: "d-js-ms-dress", title: "Dress — finishes", category: "dress", builder: dress, count: 7, startsAt: "2026-02-01T00:00:00+05:00", seed: 3 },
    { key: "d-js-ms-shirt", title: "Shirt — finishes", category: "shirt", builder: shirt, count: 6, startsAt: "2026-02-10T00:00:00+05:00", seed: 4 },
  ] as SeriesSpec<GarmentSlot>[],
);

/* The one approval by someone else: a peer art director, lukewarm. */
const nightCoatsSpecs = [
  { key: "d-js-nc-coat", title: "Night coat", category: "coat", builder: coat, count: 8, startsAt: "2026-03-02T00:00:00+05:00", seed: 5 },
  { key: "d-js-nc-jacket", title: "Night jacket", category: "jacket", builder: jacket, count: 8, startsAt: "2026-03-10T00:00:00+05:00", seed: 6 },
] as SeriesSpec<GarmentSlot>[];
const nightCoats = soloProject(
  "p-js-night-coats",
  "Night city coats",
  "Outerwear finishes for night city light.",
  "public",
  "2026-03-01T20:00:00+05:00",
  nightCoatsSpecs,
  {
    members: [
      { personKey: P.timur, roles: ["art_director"], joinedAt: "2026-03-03T10:00:00+05:00" },
      { personKey: P.bekzod, roles: ["3d_artist"], joinedAt: "2026-03-04T10:00:00+05:00" },
    ],
    reviews: [
      {
        key: "r-js-nc-coat-1",
        designKey: "d-js-nc-coat",
        versionKey: "v-js-nc-coat-8",
        baseVersionKey: "v-js-nc-coat-1",
        title: "Night coat: review",
        message: "Please check.",
        requestedByKey: P.jasur,
        reviewerKeys: [P.timur],
        criteria: STUDIO_CRITERIA,
        at: "2026-03-25T01:20:00+05:00",
        decisions: [
          {
            key: "rd-js-nc-coat-1",
            reviewerKey: P.timur,
            reviewerRole: "art_director",
            decision: "approve",
            scores: [
              { criterionId: "c-st-idea", score: 2, note: "No idea beyond the finish yet." },
              { criterionId: "c-st-colour", score: 3, note: "Dark and safe." },
              { criterionId: "c-st-craft", score: 4, note: "The finishes are believable." },
              { criterionId: "c-st-present", score: 3, note: "Standard light." },
            ],
            summary:
              "Approved as a material study: the finishes are believable. There is no idea yet beyond the finish, and the version notes do not say why anything changed.",
            at: "2026-03-27T12:00:00+05:00",
          },
        ],
      },
    ],
  },
);
nightCoats.notes.push({
  key: "n-js-nc-jacket-which",
  designKey: "d-js-nc-jacket",
  versionKey: "v-js-nc-jacket-5",
  kind: "note",
  authorKey: P.bekzod,
  body: "Which of these is the one to review? They all look the same to me.",
  anchor: null,
  at: "2026-03-18T10:00:00+05:00",
});

const streetwear = soloProject(
  "p-js-streetwear",
  "Streetwear tests",
  "Quick denim, nylon and jersey tests.",
  "private",
  "2026-05-04T20:00:00+05:00",
  [
    { key: "d-js-sw-shirt", title: "Tee", category: "shirt", builder: shirt, count: 6, startsAt: "2026-05-04T00:00:00+05:00", seed: 7 },
    { key: "d-js-sw-trousers", title: "Cargo", category: "trousers", builder: trousers, count: 6, startsAt: "2026-05-12T00:00:00+05:00", seed: 8 },
    { key: "d-js-sw-jacket", title: "Bomber", category: "jacket", builder: jacket, count: 6, startsAt: "2026-05-20T00:00:00+05:00", seed: 9 },
  ] as SeriesSpec<GarmentSlot>[],
);

const speedBuilds = soloProject(
  "p-js-speed-builds",
  "Speed builds",
  "Three garments a night.",
  "public",
  "2026-08-03T20:00:00+05:00",
  [
    { key: "d-js-sb-dress", title: "Dress, night 1", category: "dress", builder: dress, count: 5, startsAt: "2026-08-03T00:00:00+05:00", seed: 10 },
    { key: "d-js-sb-coat", title: "Coat, night 2", category: "coat", builder: coat, count: 5, startsAt: "2026-08-10T00:00:00+05:00", seed: 11 },
    { key: "d-js-sb-trousers", title: "Trousers, night 3", category: "trousers", builder: trousers, count: 5, startsAt: "2026-08-17T00:00:00+05:00", seed: 12 },
  ] as SeriesSpec<GarmentSlot>[],
);

const knitTextures = soloProject(
  "p-js-knit-textures",
  "Knit textures",
  "Jersey surface tests.",
  "private",
  "2026-10-06T20:00:00+05:00",
  [
    { key: "d-js-kt-shirt", title: "Jersey top", category: "shirt", builder: shirt, count: 6, startsAt: "2026-10-06T00:00:00+05:00", seed: 13 },
    { key: "d-js-kt-trousers", title: "Jersey trousers", category: "trousers", builder: trousers, count: 6, startsAt: "2026-10-14T00:00:00+05:00", seed: 14 },
  ] as SeriesSpec<GarmentSlot>[],
);

export const activityProjects: SeedProject[] = [materialStudies, nightCoats, streetwear, speedBuilds, knitTextures];
