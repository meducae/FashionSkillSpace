/** POST /api/mentor-verifications (mentorVerificationInput) → 201 { evidence: EvidenceDTO } */
import { mentorVerificationInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readEvidence } from "@/server/read/skills";
import { verifySkills } from "@/server/services/portfolio";

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const input = await readJson(req, mentorVerificationInput);
  const ctx = getContext();
  const { evidenceId } = verifySkills(ctx, viewer, input);
  return json({ evidence: readEvidence(ctx, viewer, evidenceId) }, 201);
});
