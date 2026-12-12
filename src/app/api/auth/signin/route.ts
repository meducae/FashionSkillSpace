/** POST /api/auth/signin {email,password} → { viewer } + session cookie. */
import { signInInput } from "@/contracts/api";
import { clientAddress } from "@/server/auth/rate-limit";
import { setSessionCookie } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { toViewer } from "@/server/dto/people";
import { users } from "@/server/db/schema";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { signIn } from "@/server/services/auth";
import { eq } from "drizzle-orm";

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const input = await readJson(req, signInInput);
  const ctx = getContext();
  const session = await signIn(ctx, input, clientAddress(req.headers));
  await setSessionCookie(session.token, session.expiresAt);
  const user = ctx.db.select().from(users).where(eq(users.id, session.userId)).get()!;
  return json({ viewer: toViewer(ctx.db, user) });
});
