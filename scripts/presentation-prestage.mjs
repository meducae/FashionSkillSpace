// Prepares the presentation's dedicated demonstration project through the real product (founder's brief §15):
// "URBAN HERITAGE · Demo collection", owned by the flagship designer (Nilufar), with Akmal invited and accepted as art
// director, so a garment created live can be reviewed and approved on stage. Idempotent: an existing project is reused.
// Writes only this project, its membership and one invitation. Run it on the live demo once, then snapshot:
//   node scripts/presentation-prestage.mjs http://127.0.0.1:3000  &&  scripts/lead-live-demo.sh snapshot
// Prints the project id (put it in $LIVE/.presentation.env as PRESENTATION_PROJECT_ID).
import { request } from "@playwright/test";

const base = process.argv[2];
if (!base) {
  console.error("usage: node scripts/presentation-prestage.mjs <baseUrl>");
  process.exit(2);
}
const TITLE = "URBAN HERITAGE · Demo collection";
const DESCRIPTION =
  "Contemporary Uzbek fashion: a demonstration collection for the ATELIER 3D presentation. Every piece in it is created live, from a garment type, with no 3D model.";
const ART_DIRECTOR = "u-akmal";

const headers = { Origin: base };
async function as(step) {
  const ctx = await request.newContext({ baseURL: base, extraHTTPHeaders: headers });
  const res = await ctx.get(`/demo/step/${step}`, { maxRedirects: 0 });
  if (res.status() >= 400) throw new Error(`demo sign-in via ${step} failed: ${res.status()}`);
  return ctx;
}
const ok = async (res, what) => {
  if (!res.ok()) throw new Error(`${what}: ${res.status()} ${(await res.text()).slice(0, 300)}`);
  return res.json().catch(() => ({}));
};

const designer = await as("start"); // Nilufar
const mine = await ok(await designer.get("/api/projects?can=design.create"), "list projects");
const list = Array.isArray(mine) ? mine : (mine.projects ?? mine.items ?? []);
let project = list.find((p) => p.title === TITLE) ?? null;
if (project) {
  console.log(`reusing ${project.id}`);
} else {
  project = await ok(
    await designer.post("/api/projects", { data: { title: TITLE, description: DESCRIPTION, visibility: "private", myRoles: ["designer"] } }),
    "create project",
  );
  project = project.project ?? project;
  console.log(`created ${project.id}`);
}

const reviewers = await ok(await designer.get(`/api/projects/${project.id}/reviewers`), "reviewers");
const already = (Array.isArray(reviewers) ? reviewers : (reviewers.reviewers ?? [])).some((r) => (r.user?.id ?? r.id ?? r.userId) === ART_DIRECTOR);
if (already) {
  console.log("art director already a member");
} else {
  const invitation = await ok(
    await designer.post(`/api/projects/${project.id}/invitations`, {
      data: { userId: ART_DIRECTOR, roles: ["art_director"], message: "Art direction and approvals for the URBAN HERITAGE demonstration collection." },
    }),
    "invite art director",
  );
  const director = await as("signoff"); // Akmal
  await ok(await director.post(`/api/invitations/${(invitation.invitation ?? invitation).id}/accept`), "accept invitation");
  await director.dispose();
  console.log("art director invited and accepted");
}
await designer.dispose();
console.log(`PRESENTATION_PROJECT_ID=${project.id}`);
