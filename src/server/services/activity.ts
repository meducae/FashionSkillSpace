/** Activity feed writer. `summary` holds user content only (titles, labels); the UI composes sentences. */
import type { ActivityDTO } from "@/contracts/domain";
import { newId } from "@/lib/ids";
import type { Ctx } from "../context";
import type { Db } from "../db";
import { activity, projects } from "../db/schema";
import { eq } from "drizzle-orm";

export function recordActivity(
  tx: Db,
  ctx: Ctx,
  entry: {
    projectId: string;
    actorId: string | null;
    verb: ActivityDTO["verb"];
    objectId: string;
    summary?: string;
    data?: Record<string, string | number | null>;
  },
): void {
  const at = ctx.now().toISOString();
  tx.insert(activity)
    .values({
      id: newId("act"),
      projectId: entry.projectId,
      actorId: entry.actorId,
      verb: entry.verb,
      objectId: entry.objectId,
      summary: (entry.summary ?? "").slice(0, 280),
      data: entry.data ?? null,
      createdAt: at,
    })
    .run();
  tx.update(projects).set({ updatedAt: at }).where(eq(projects.id, entry.projectId)).run();
}
