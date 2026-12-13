/**
 * Events outside projects: mentor verifications (Ustaxona), a brand's shortlist and invitations.
 * OWNER: atelier-product.
 */
import { BRIEFS } from "./briefs";
import { P } from "./people";
import type { SeedInvitation, SeedMentorVerification, SeedShortlistEntry } from "./types";

export const mentorVerifications: SeedMentorVerification[] = [
  {
    key: "mv-sevara-graduation",
    learnerKey: P.sevara,
    mentorKey: P.gulchehra,
    projectKey: null,
    versionKey: null,
    role: "designer",
    skills: ["silhouette_design", "colour_direction"],
    statement:
      "Sevara 2022-yilgi bitiruv kolleksiyasida kechki libos siluetini va rang yechimini mustaqil va puxta ishladi. Ishlarini oʻz koʻzim bilan koʻrganman.",
    at: "2024-03-20T12:00:00+05:00",
  },
  {
    key: "mv-bekzod-graduation",
    learnerKey: P.bekzod,
    mentorKey: P.anna,
    projectKey: null,
    versionKey: null,
    role: "3d_artist",
    skills: ["digital_garment_build", "material_realism"],
    statement:
      "Verified in person at Bekzod's graduation review: three garment builds at correct scale with clean materials, presented without exaggerating the cloth.",
    at: "2024-06-14T12:00:00+05:00",
  },
  {
    key: "mv-nilufar-capstone",
    learnerKey: P.nilufar,
    mentorKey: P.gulchehra,
    projectKey: "p-ustaxona-capstone",
    versionKey: "v-ux-shirt-3",
    role: "designer",
    skills: ["colour_direction", "silhouette_design"],
    statement:
      "Nilufar bitiruv ishida rang va siluetni mustaqil hal qildi: yoqasiz chopon chizigʻi va shifer-zaʼfaron juftligi uning oʻz qarori. Bukle masshtabi va taqdimot ustida hali ishlash kerak.",
    at: "2026-06-20T12:00:00+05:00",
  },
  {
    key: "mv-aziza-capstone",
    learnerKey: P.aziza,
    mentorKey: P.gulchehra,
    projectKey: "p-ustaxona-capstone",
    versionKey: null,
    role: "model",
    skills: ["fit_assessment"],
    statement:
      "Aziza bitiruv kiyib koʻrishlarida boʻyin chizigʻidagi muammoni aniq koʻrsatdi; uning izohi konstruktor uchun tayyor topshiriq edi.",
    at: "2026-06-21T12:00:00+05:00",
  },
];

export const shortlists: SeedShortlistEntry[] = [
  {
    key: "sl-archive-sevara",
    briefKey: BRIEFS.archiveTailoring.key,
    personKey: P.sevara,
    addedByKey: P.freja,
    note: "Stayed strictly inside the archive on Second Life and was selected. Ask about tailoring proportion.",
    at: "2026-12-05T15:00:00+05:00",
  },
];

export const invitations: SeedInvitation[] = [
  {
    key: "inv-cc-aziza",
    kind: "project",
    projectKey: "p-concrete-clay",
    briefKey: null,
    inviteeKey: P.aziza,
    invitedByKey: P.nilufar,
    roles: ["model"],
    message: "Aziza, TOLA's toile fittings are on 4 and 18 December. Would you be our model for the capsule?",
    status: "accepted",
    at: "2026-11-19T10:00:00+05:00",
    respondedAt: "2026-11-19T11:00:00+05:00",
  },
  {
    key: "inv-archive-sevara",
    kind: "brief",
    projectKey: null,
    briefKey: BRIEFS.archiveTailoring.key,
    inviteeKey: P.sevara,
    invitedByKey: P.freja,
    roles: ["designer"],
    message: "Sevara, your Second Life trousers go into production this season. Would you take on Archive Tailoring with us?",
    status: "accepted",
    at: "2026-12-06T10:00:00+05:00",
    respondedAt: "2026-12-07T09:00:00+05:00",
  },
];
