/** GET /api/talent?role=&skill=&minBand=&q=&limit= → TalentCardDTO[] (ranked by verified skills, never activity) */
import { talentQuery } from "@/contracts/api";
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, parseQuery, route } from "@/server/http";
import { readTalent } from "@/server/read/skills";

export const GET = route(async (req: Request) => {
  const q = parseQuery(req, talentQuery);
  return json(readTalent(getContext(), await getViewer(), q));
});
