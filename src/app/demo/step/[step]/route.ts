/**
 * GET /demo/step/:step — the guided demo path of the final presentation (D-021). Demo mode only (ATELIER_DEMO_LOGIN).
 * Signs in the step's labelled demo persona (the same service as the demo sign-in button) and lands on the exact
 * screen of the flagship story, so the live demo runs in one window with no sign-in on stage. Nothing is mocked: the
 * screens are the real product with real data.
 *
 * A GET that changes the session is accepted only for navigations started on this site or typed/bookmarked
 * (Sec-Fetch-Site same-origin | none). Anything else lands on the /demo hub without signing in. Links to these steps
 * must be plain <a> elements (never prefetched).
 */
import { and, desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_PATH_COOKIE, DEMO_STEP_COOKIE, DEMO_STEPS, FLAGSHIP, isDemoStep, type DemoStepSlug } from "@/features/presentation/flagship";
import { LOCALE_COOKIE } from "@/i18n/config";
import { clientAddress } from "@/server/auth/rate-limit";
import { setSessionCookie } from "@/server/auth/viewer";
import { getContext, type Ctx } from "@/server/context";
import { demoProjectId } from "@/features/presentation/server/demo-project";
import { reviews } from "@/server/db/schema";
import { demoLoginEnabled } from "@/server/env";
import { AppError } from "@/server/errors";
import { demoSignIn } from "@/server/services/auth";

function target(ctx: Ctx, step: DemoStepSlug): string {
  const flagship = `/projects/${FLAGSHIP.projectId}`;
  const demo = demoProjectId();
  switch (step) {
    case "start":
      return "/presentation#1";
    case "create":
      // The live demo's garment is created in the demonstration project (or, without one, for the TOLA brief).
      return demo === FLAGSHIP.projectId
        ? `/create?brief=${encodeURIComponent(FLAGSHIP.briefId)}&project=${encodeURIComponent(demo)}`
        : `/create?project=${encodeURIComponent(demo)}`;
    case "signoff": {
      // The review the designer just requested in the demo project; none yet: the reviewer's attention list.
      const open = ctx.db
        .select({ id: reviews.id })
        .from(reviews)
        .where(and(eq(reviews.projectId, demo), eq(reviews.status, "open")))
        .orderBy(desc(reviews.createdAt))
        .get();
      return open ? `/projects/${encodeURIComponent(demo)}/reviews/${open.id}` : "/studio";
    }
    case "folio":
      return "/u/nilufar";
    case "brief":
      return `/briefs/${FLAGSHIP.briefId}`;
    case "team":
      return flagship;
    case "studio":
      return `${flagship}/atelier/${FLAGSHIP.designId}`;
    case "talent":
      return "/studio/talent";
    case "back":
      // The demo ends on the portfolio; the deck resumes at slide 7 (technology).
      return "/presentation#7";
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ step: string }> }) {
  if (!demoLoginEnabled()) return new Response("Not found", { status: 404 });
  const { step } = await params;
  if (!isDemoStep(step)) return new Response("Not found", { status: 404 });

  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") redirect("/demo");

  const def = DEMO_STEPS.find((d) => d.slug === step)!;
  const ctx = getContext();
  let failed: string | null = null;
  if (def.persona) {
    try {
      const session = demoSignIn(ctx, def.persona, clientAddress(req.headers));
      await setSessionCookie(session.token, session.expiresAt);
    } catch (err) {
      failed = err instanceof AppError ? err.code : "internal";
    }
  }
  if (failed) redirect(`/demo?error=${encodeURIComponent(failed)}`);

  const onPath = step !== "start" && step !== "back";
  const jar = await cookies();
  // The presentation is given in Uzbek (founder's decision), so the product on stage opens in Uzbek too.
  if (step === "start") jar.set(LOCALE_COOKIE, "uz", { path: "/", sameSite: "lax", maxAge: 365 * 24 * 60 * 60 });
  jar.set(DEMO_PATH_COOKIE, onPath ? "1" : "", {
    path: "/",
    sameSite: "lax",
    httpOnly: false,
    maxAge: onPath ? 4 * 60 * 60 : 0,
  });
  // The step last taken, so the rail knows "studio" from "result" (same page) and that a piece created in the
  // create step is still that step. A plain slug, no identity.
  jar.set(DEMO_STEP_COOKIE, onPath ? step : "", { path: "/", sameSite: "lax", httpOnly: false, maxAge: onPath ? 4 * 60 * 60 : 0 });
  redirect(target(ctx, step));
}
