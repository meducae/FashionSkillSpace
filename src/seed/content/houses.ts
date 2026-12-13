/**
 * Seeded houses — all fictional (names checked against public web results on 2026-12-13; no matching brand found).
 * TOLA: a Tashkent label that grew out of export sewing — the "own brands, more value added" story from the
 * hackathon materials. Chinor Knit: a Namangan contract knitter launching its own label. Halde Mørk: the
 * international house. Ustaxona: the education partner whose mentors verify learners' evidence.
 * OWNER: atelier-product.
 */
import { P } from "./people";
import { COLOUR } from "./state";
import type { SeedHouse } from "./types";

export const HOUSES = {
  tola: {
    key: "h-tola",
    slug: "tola",
    name: "TOLA",
    kind: "house",
    city: "Tashkent",
    about:
      "TOLA means “fibre” in Uzbek. For twelve years our workshop sewed for other people’s labels; since 2022 we design and make our own outerwear and dresses in Tashkent, in cotton, silk and wool from the Fergana Valley. We publish briefs because the next people in our studio are studying right now, and we would rather find them through their work.",
    website: null,
    identity: {
      palette: ["#1f1d1b", COLOUR.chalk, COLOUR.concreteSand, COLOUR.brickTerracotta],
      paletteNames: ["Ink", "Chalk", "Concrete sand", "Brick terracotta"],
      values: ["Made in Tashkent, from fibre to finish", "Fewer, better pieces", "Straight cuts, honest cloth"],
      voice: "Plain, precise and warm. We say what a garment is made of and where.",
      references: [
        "Tashkent's modernist architecture of the 1960s–80s",
        "The straight, layered cut of the chapan",
        "Abr (ikat) weaving of the Fergana Valley",
      ],
    },
    members: [
      { personKey: P.dildora, title: "Founder" },
      { personKey: P.akmal, title: "Art director" },
    ],
    createdAt: "2025-01-28T09:30:00+05:00",
  },
  halde: {
    key: "h-halde-mork",
    slug: "halde-mork",
    name: "Halde Mørk",
    kind: "house",
    city: "Copenhagen",
    about:
      "A Copenhagen house making eveningwear and tailoring in small runs since 2014. Since 2024 every collection starts in our own archive of deadstock cloth: nothing new is bought until the archive is used. We work with designers wherever they are.",
    website: null,
    identity: {
      palette: [COLOUR.eveningGround, COLOUR.bottleBlack, COLOUR.oldGold, "#e9e4dc"],
      paletteNames: ["Night", "Bottle black", "Old gold", "Bone"],
      values: ["The archive first", "Restraint over effect", "Made to be repaired"],
      voice: "Quiet and exact. Fewer adjectives, more facts about the cloth.",
      references: ["Scandinavian evening tailoring", "Darned and mended textiles", "Candle-lit interiors"],
    },
    members: [
      { personKey: P.freja, title: "Head of talent and partnerships" },
      { personKey: P.mads, title: "Art director" },
    ],
    createdAt: "2025-01-20T12:00:00+05:00",
  },
  chinor: {
    key: "h-chinor-knit",
    slug: "chinor-knit",
    name: "Chinor Knit",
    kind: "house",
    city: "Namangan",
    about:
      "Chinor Knit — Namangandagi trikotaj fabrikasi. 2009-yildan beri Yevropa brendlari uchun buyurtma asosida tikamiz; 2025-yildan oʻz nomimiz bilan erkaklar trikotaj kiyimlarini chiqaryapmiz. Paxtadan ipgacha, ipdan kiyimgacha: hammasi vodiyda.",
    website: null,
    identity: {
      palette: [COLOUR.olive, COLOUR.milk, COLOUR.graphite, "#8c6a4f"],
      paletteNames: ["Zaytun", "Sut rang", "Grafit", "Yongʻoq"],
      values: ["Vodiyda tayyorlangan", "Har kuni kiyiladigan sifat", "Halol narx"],
      voice: "Oddiy va aniq. Mato, ip va bichim haqida gapiramiz.",
      references: ["Fargʻona vodiysi paxtasi", "Sport trikotaji", "Toshkent koʻchalaridagi ish kiyimi"],
    },
    members: [{ personKey: P.otabek, title: "Asoschi" }],
    createdAt: "2025-06-02T09:00:00+05:00",
  },
  ustaxona: {
    key: "h-ustaxona",
    slug: "ustaxona",
    name: "Ustaxona School of Fashion Practice",
    kind: "school",
    city: "Tashkent",
    about:
      "An independent school in Tashkent that teaches fashion design as practice: every course ends in work for a real house, reviewed by people from the industry. Our mentors verify learners’ evidence on ATELIER 3D and sign it with their names.",
    website: null,
    identity: {
      palette: ["#2c2a26", "#f1ede4", COLOUR.saffron, COLOUR.slateBlue],
      paletteNames: ["Charcoal", "Paper", "Saffron", "Slate blue"],
      values: ["Ustoz–shogird: learning next to a master", "Industry-reviewed work", "Evidence over certificates"],
      voice: "Encouraging and exact. We name what is good and what is not ready yet.",
      references: ["Atelier apprenticeship", "Live briefs from houses"],
    },
    members: [
      { personKey: P.gulchehra, title: "Mentor, costume design" },
      { personKey: P.anna, title: "Visiting mentor, digital garment" },
    ],
    createdAt: "2024-02-01T09:00:00+05:00",
  },
} satisfies Record<string, SeedHouse>;

export const H = Object.fromEntries(Object.entries(HOUSES).map(([slot, h]) => [slot, h.key])) as Record<
  keyof typeof HOUSES,
  string
>;

export const houses: SeedHouse[] = Object.values(HOUSES);
