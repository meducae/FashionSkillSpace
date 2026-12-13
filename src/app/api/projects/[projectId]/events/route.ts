/**
 * GET /api/projects/:id/events?designId=&versionId= — Server-Sent Events (architecture §7, src/contracts/realtime.ts).
 * Each message: `event: <type>` + `data: <ProjectEvent JSON>`. Members join presence (location from the query,
 * updated via POST /presence). Every 15 s: a `: ping` comment, and the session and project access are re-checked —
 * the stream closes as soon as either is gone (QA-007). 404 when the project is not visible (no existence oracle).
 */
import type { PresenceUser, ProjectEvent } from "@/contracts/realtime";
import { newId } from "@/lib/ids";
import { canViewProject, loadProjectFacts, loadSubject } from "@/server/authz";
import { resolveSession } from "@/server/auth/sessions";
import { getViewer, readSessionToken } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { AppError } from "@/server/errors";
import { errorResponse, parseId } from "@/server/http";
import { joinPresence, leavePresence, presenceFor, reserveConnection, subscribeProject } from "@/server/realtime/bus";
import { ids } from "@/server/route-kit";

export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 15_000;

type Params = { params: Promise<{ projectId: string }> };

function optionalId(value: string | null): string | null {
  return value ? parseId(value) : null;
}

export async function GET(req: Request, { params }: Params): Promise<Response> {
  try {
    const { projectId } = await ids(params);
    const url = new URL(req.url);
    const designId = optionalId(url.searchParams.get("designId"));
    const versionId = optionalId(url.searchParams.get("versionId"));
    const ctx = getContext();
    const viewer = await getViewer();
    const token = viewer ? await readSessionToken() : null;
    const subject = loadSubject(ctx.db, viewer);
    const facts = loadProjectFacts(ctx.db, viewer?.id ?? null, projectId);
    if (!facts || !canViewProject(subject, facts)) throw new AppError("not_found", "project not found");

    const release = reserveConnection(viewer ? [`user:${viewer.id}`] : [`anon:${projectId}`]);
    if (!release) throw new AppError("rate_limited", "too many live connections", { retryAfterSeconds: 30 });
    const encoder = new TextEncoder();
    const connectionId = newId("sse");
    let cleanup: () => void = () => undefined;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;
        const send = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            cleanup();
          }
        };
        const sendEvent = (event: ProjectEvent) => send(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
        const stillAllowed = () => {
          if (viewer && !resolveSession(ctx, token)) return false;
          const current = loadProjectFacts(ctx.db, viewer?.id ?? null, projectId);
          return !!current && canViewProject(loadSubject(ctx.db, viewer), current);
        };

        send("retry: 3000\n\n");
        const unsubscribe = subscribeProject(projectId, sendEvent);
        const member = !!viewer && facts.memberRoles !== null;
        if (member && viewer) {
          const presence: PresenceUser = {
            userId: viewer.id,
            name: viewer.name,
            handle: viewer.handle,
            role: facts.memberRoles?.[0] ?? null,
            location: designId || versionId ? { designId, versionId } : null,
            since: new Date().toISOString(),
          };
          joinPresence(projectId, connectionId, presence); // broadcasts presence to everyone, including us
        } else {
          sendEvent({ type: "presence", projectId, users: presenceFor(projectId) });
        }
        const heartbeat = setInterval(() => {
          try {
            if (!stillAllowed()) return cleanup();
          } catch {
            return cleanup();
          }
          send(`: ping ${Date.now()}\n\n`);
        }, HEARTBEAT_MS);

        cleanup = () => {
          if (closed) return;
          closed = true;
          release();
          clearInterval(heartbeat);
          unsubscribe();
          if (member) leavePresence(projectId, connectionId);
          try {
            controller.close();
          } catch {
            // already closed by the client
          }
        };
        req.signal.addEventListener("abort", () => cleanup(), { once: true });
      },
      cancel() {
        cleanup();
        release();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
