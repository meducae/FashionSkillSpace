/**
 * Href builders for every route the public experience links to. OWNER: atelier-uipub.
 * Workspace routes (/projects/**) belong to atelier-uiws; they are listed here only so links stay consistent.
 */
const seg = (value: string) => encodeURIComponent(value);

export const routes = {
  home: "/",
  discover: "/discover",
  briefs: "/briefs",
  brief: (briefId: string) => `/briefs/${seg(briefId)}`,
  houses: "/houses",
  house: (slug: string) => `/houses/${seg(slug)}`,
  folio: (handle: string) => `/u/${seg(handle)}`,
  evidence: (handle: string, evidenceId: string) => `/u/${seg(handle)}#evidence-${seg(evidenceId)}`,
  studio: "/studio",
  studioNewBrief: "/studio/briefs/new",
  studioTalent: "/studio/talent",
  signin: "/signin",
  signup: "/signup",
  credits: "/credits",
  /** The garment builder (lead, D-022 §2): ?brief= leads with its palette, ?project= preselects the project, and
   *  ?garment=<library id>&fabric=<fabric id>&colour=<hex without #> hand over a garment styled elsewhere. */
  create: "/create",
  /** Start from a library base garment and style it (FDS: "Use a template"). */
  createTemplate: "/create?template=1",
  /** A project page with its upload dialog open (FDS: "Import 3D"; uiws's UploadPieceDialog opens on ?upload=1). */
  projectUpload: (projectId: string) => `/projects/${seg(projectId)}?upload=1`,
  createFrom: (from: { brief?: string; project?: string; garment?: string; fabric?: string; colour?: string }) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(from)) if (value) query.set(key, value);
    const qs = query.toString();
    return qs ? `/create?${qs}` : "/create";
  },
  project: (projectId: string) => `/projects/${seg(projectId)}`,
  atelier: (projectId: string, designId: string) => `/projects/${seg(projectId)}/atelier/${seg(designId)}`,
  review: (projectId: string, reviewId: string) => `/projects/${seg(projectId)}/reviews/${seg(reviewId)}`,
} as const;

/** Where a signed-in person must never be sent back to (it would redirect to itself). */
const AUTH_PATH = /^\/(?:signin|signup)(?:[/?#]|$)/;

/**
 * Accept only same-origin relative paths for post-auth redirects ("/studio", "/briefs/b1?x=1").
 * Rejects protocol-relative ("//evil"), backslash tricks ("/\\evil") and absolute URLs, and re-checks the result after
 * URL normalisation: dot segments ("/.//evil", "/a/..//evil", "/%2e//evil") collapse to "//evil", which a browser
 * would follow off-site. The auth pages themselves are refused so a signed-in redirect cannot loop.
 */
export function safeNextPath(value: unknown, fallback: string = routes.studio): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  try {
    const url = new URL(value, "http://atelier.invalid");
    if (url.origin !== "http://atelier.invalid") return fallback;
    const path = `${url.pathname}${url.search}${url.hash}`;
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return fallback;
    if (AUTH_PATH.test(path)) return fallback;
    return path;
  } catch {
    return fallback;
  }
}

/** External links from user or brand data: only http(s) URLs are rendered as links (no javascript:, data:, etc.). */
export function safeExternalUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}
