/** Server loader for the project page (authorised by the platform's queries). Null = 404. */
import "server-only";
import type { ProjectPageData } from "../data/types";
import { devProjectPage } from "../dev/fixture";
import { DEV_FIXTURE_ID } from "@/features/workspace/dev/fixture";

export async function loadProjectPage(args: { projectId: string; as?: string | null; newPiece?: string | null }): Promise<ProjectPageData | null> {
  if (process.env.NODE_ENV !== "production" && args.projectId === DEV_FIXTURE_ID) {
    return devProjectPage(args.as ?? null, args.newPiece ?? null);
  }
  // Real data: wired to src/server/queries/* as soon as atelier-platform publishes them.
  return null;
}
