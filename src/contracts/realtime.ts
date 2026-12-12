/**
 * Realtime events on GET /api/projects/:projectId/events (Server-Sent Events).
 * Each SSE message: `event: <type>` + `data: <JSON of the event>`. Clients refetch the affected resource.
 * OWNER: lead. Producer: platform (bus) + ai (ai.run.updated). Consumers: ui sessions.
 */
import type { AiRunStatus, AiRunStep } from "./ai";

export interface PresenceUser {
  userId: string;
  name: string;
  handle: string;
  role: string | null;
  /** Where they are: e.g. { designId } when in the atelier, or null on the project page. */
  location: { designId: string | null; versionId: string | null } | null;
  since: string; // ISO
}

export type ProjectEvent =
  | { type: "presence"; projectId: string; users: PresenceUser[] }
  | {
      type: "version.created";
      projectId: string;
      designId: string;
      versionId: string;
      number: number;
      alternativeId: string;
      authorId: string;
    }
  | { type: "design.updated"; projectId: string; designId: string }
  | { type: "note.created"; projectId: string; designId: string; noteId: string; authorId: string | null }
  | { type: "note.updated"; projectId: string; designId: string; noteId: string }
  | { type: "review.updated"; projectId: string; reviewId: string; status: string }
  | {
      type: "ai.run.updated";
      projectId: string;
      runId: string;
      status: AiRunStatus;
      step: AiRunStep | null;
    };

export type ProjectEventType = ProjectEvent["type"];
