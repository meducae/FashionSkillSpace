/** POST /api/auth/signup {name,handle,email,password,primaryRole} → 201 { viewer } + session cookie. */
import { signUpInput } from "@/contracts/api";
import { isLocale } from "@/i18n/config";
import { clientAddress } from "@/server/auth/rate-limit";
import { setSessionCookie } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { users } from "@/server/db/schema";
import { toViewer } from "@/server/dto/people";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { signUp } from "@/server/services/auth";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const input = await readJson(req, signUpInput);
  const ctx = getContext();
  const cookieLocale = (await cookies()).get("ATELIER_LOCALE")?.value;
  const session = await signUp(ctx, input, clientAddress(req.headers), isLocale(cookieLocale) ? cookieLocale : "en");
  await setSessionCookie(session.token, session.expiresAt);
  const user = ctx.db.select().from(users).where(eq(users.id, session.userId)).get()!;
  return json({ viewer: toViewer(ctx.db, user) }, 201);
});
