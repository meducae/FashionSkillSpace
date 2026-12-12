/** POST /api/auth/signout → 204, session revoked and cookie cleared. */
import { clearSessionCookie, readSessionToken } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, route } from "@/server/http";
import { signOut } from "@/server/services/auth";

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  signOut(getContext(), await readSessionToken());
  await clearSessionCookie();
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
