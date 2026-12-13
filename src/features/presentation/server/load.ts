import "server-only";
/**
 * Loads what the presentation shows (D-021), through the same permission-checked queries as every page: the viewer
 * sees only what they may see. The demo steps sign the presenter in as a team member of the flagship project, so the
 * flagship piece and its newest sign-off are visible on stage. Anyone else gets public seeded work, labelled as such.
 */
import { renderSVG } from "uqr";
import type { StateChange } from "@/contracts/design-state";
import type { EvidenceDTO, ReviewDTO, VersionSummary } from "@/contracts/domain";
import type { SkillId } from "@/contracts/skills";
import { compareVersions, getDesign, getProjectDetail, getReview, getVersionDetail, listDesignReviews } from "@/server/queries";
import type { PresentationData, PresentationGarment, PresentationProof, ProofChange, ProofSide } from "../types";
import { FLAGSHIP } from "../flagship";

/** Seeded ids are readable slugs (r-…); reviews made in the running product get generated ids (rev_…, src/lib/ids). */
const isSeedId = (id: string) => /^[a-z]+-/.test(id);

const PREVIEW_ORDER = ["three_quarter", "front", "back"] as const;

function pickPreview(v: VersionSummary | null): ProofSide["preview"] {
  if (!v) return null;
  for (const view of PREVIEW_ORDER) {
    const p = v.previews.find((x) => x.view === view);
    if (p) return p;
  }
  return v.previews[0] ?? null;
}

/** "p3-collar" → "collar"; "wool-boucle" → "wool boucle". Display only. */
const words = (id: string) => id.replace(/^p\d+-/, "").replace(/[-_]+/g, " ").trim();

// Colour and fabric only: "pattern" is a texture placement (scale/rotation/offset), not something a slide can show.
const SHOWN_FIELDS = new Set<string>(["color", "material"]);

function compactChanges(changes: StateChange[]): ProofChange[] {
  const out: ProofChange[] = [];
  for (const c of changes) {
    // A slide shows what a person sees: colour and fabric. Finish and placement numbers stay in the product.
    if (c.scope !== "part" || !SHOWN_FIELDS.has(c.field)) continue;
    const show = (v: unknown) => (typeof v === "string" ? v : v == null ? null : String(v));
    out.push({
      part: words(c.partId),
      field: c.field,
      from: c.field === "material" && typeof c.from === "string" ? words(c.from) : show(c.from),
      to: c.field === "material" && typeof c.to === "string" ? words(c.to) : show(c.to),
    });
  }
  return out.slice(0, 3);
}

async function loadGarment(): Promise<PresentationGarment | null> {
  const candidates = [
    { designId: FLAGSHIP.designId, flagship: true },
    { designId: FLAGSHIP.publicDesignId, flagship: false },
  ];
  for (const c of candidates) {
    const design = await getDesign(c.designId);
    if (!design?.line) continue;
    const [head, project] = await Promise.all([getVersionDetail(design.line.id), getProjectDetail(design.projectId)]);
    if (!head) continue;
    return {
      flagship: c.flagship,
      designId: design.id,
      designTitle: design.title,
      projectTitle: project?.title ?? null,
      briefTitle: project?.brief?.title ?? null,
      houseName: project?.brief?.brand.name ?? null,
      versionNumber: head.number,
      state: head.state,
    };
  }
  return null;
}

function approvedFirst(reviews: ReviewDTO[]): string[] {
  return reviews
    .filter((r) => r.status === "approved")
    .sort((a, b) => (b.decidedAt ?? b.createdAt).localeCompare(a.decidedAt ?? a.createdAt))
    .map((r) => r.id);
}

function designerOf(review: ReviewDTO, evidence: EvidenceDTO[]) {
  const ev = evidence.find((e) => e.user.id === review.version.author.id) ?? evidence[0];
  const user = ev?.user ?? review.version.author;
  const credit = review.version.credits.find((c) => c.userId === user.id);
  return { name: user.name, handle: user.handle, role: credit?.role ?? ev?.role ?? user.primaryRole, ev };
}

async function loadProof(): Promise<PresentationProof | null> {
  const live = approvedFirst((await listDesignReviews(FLAGSHIP.designId)) ?? []);
  const ids = [...live, FLAGSHIP.seedReviewId, FLAGSHIP.publicReviewId];
  for (const id of ids) {
    const found = await getReview(id);
    if (!found || found.review.status !== "approved") continue;
    const { review, evidence } = found;
    const before = review.baseVersion;
    const compared = before ? await compareVersions(before.id, review.version.id) : null;
    const decision = [...review.decisions].reverse().find((d) => d.decision === "approve") ?? null;
    const designer = designerOf(review, evidence);
    const [design, project] = await Promise.all([getDesign(review.designId), getProjectDetail(review.projectId)]);
    const skills = [...new Set(evidence.filter((e) => e.user.id === designer.ev?.user.id).flatMap((e) => e.skills))] as SkillId[];
    return {
      source: isSeedId(review.id) ? "seed" : "live",
      reviewId: review.id,
      designTitle: design?.title ?? review.title,
      projectTitle: project?.title ?? null,
      houseName: project?.brief?.brand.name ?? null,
      before: { number: before?.number ?? review.version.number - 1, preview: pickPreview(before) },
      after: { number: review.version.number, preview: pickPreview(review.version) },
      changes: compactChanges(compared?.changes ?? []),
      designer: { name: designer.name, handle: designer.handle, role: designer.role },
      reviewer: decision ? { name: decision.reviewer.name, role: decision.reviewerRole } : null,
      summary: decision?.summary ?? "",
      decidedAt: review.decidedAt,
      skills,
    };
  }
  return null;
}

/** The closing slide's address. Configured per deployment; a missing value hides the QR rather than inventing one. */
function presentationUrl(): string | null {
  const raw = (process.env.PRESENTATION_URL ?? process.env.SITE_URL ?? "").trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString().replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

export async function loadPresentation(): Promise<PresentationData> {
  const [garment, proof] = await Promise.all([loadGarment(), loadProof()]);
  const url = presentationUrl();
  const qrSvg = url ? renderSVG(url, { ecc: "M", border: 2, whiteColor: "#f2efe9", blackColor: "#0b0c0e" }) : null;
  const team = process.env.PRESENTATION_TEAM?.trim() || null;
  return { garment, proof, url, qrSvg, team };
}
