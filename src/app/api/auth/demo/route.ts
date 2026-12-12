/**
 * GET  /api/auth/demo → { enabled, personas: DemoPersonaDTO[] }   (labelled demo access; ATELIER_DEMO_LOGIN)
 * POST /api/auth/demo {handle} → { viewer } + session cookie     (403 demo_disabled when off)
 */
import { demoSignInInput } from "@/contracts/api";
import type { Locale } from "@/contracts/domain";
import { clientAddress } from "@/server/auth/rate-limit";
import { setSessionCookie } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { users } from "@/server/db/schema";
import { toViewer } from "@/server/dto/people";
import { demoLoginEnabled } from "@/server/env";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { demoPersonas, demoSignIn } from "@/server/services/auth";
import { eq } from "drizzle-orm";
import { getLocale } from "next-intl/server";

export const GET = route(async () => {
  const locale = (await getLocale()) as Locale;
  return json({ enabled: demoLoginEnabled(), personas: demoPersonas(getContext(), locale) });
});

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const { handle } = await readJson(req, demoSignInInput);
  const ctx = getContext();
  const session = demoSignIn(ctx, handle, clientAddress(req.headers));
  await setSessionCookie(session.token, session.expiresAt);
  const user = ctx.db.select().from(users).where(eq(users.id, session.userId)).get()!;
  return json({ viewer: toViewer(ctx.db, user) });
});
