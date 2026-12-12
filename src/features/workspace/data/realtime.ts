"use client";
/**
 * Project event stream for the atelier (SSE, contract in src/contracts/realtime.ts).
 * Temporary local subscription until atelier-platform's `useProjectEvents` lands in src/client; same semantics:
 * reconnect with backoff, presence location announced via query params, events delivered as typed objects.
 */
import { useEffect, useRef, useState } from "react";
import type { PresenceUser, ProjectEvent } from "@/contracts/realtime";

export type StreamStatus = "connecting" | "open" | "closed";

export function useProjectStream(
  projectId: string,
  location: { designId: string | null; versionId: string | null },
  enabled: boolean,
  onEvent: (event: ProjectEvent) => void,
): { status: StreamStatus; presence: PresenceUser[] } {
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });
  const [status, setStatus] = useState<StreamStatus>("connecting");
  const [presence, setPresence] = useState<PresenceUser[]>([]);

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined") return;
    let source: EventSource | null = null;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;
    const params = new URLSearchParams();
    if (location.designId) params.set("designId", location.designId);
    if (location.versionId) params.set("versionId", location.versionId);
    const url = `/api/projects/${encodeURIComponent(projectId)}/events${params.size ? `?${params}` : ""}`;
    const types: ProjectEvent["type"][] = [
      "presence",
      "version.created",
      "design.updated",
      "note.created",
      "note.updated",
      "review.updated",
      "ai.run.updated",
    ];

    const connect = () => {
      if (closed) return;
      setStatus("connecting");
      source = new EventSource(url, { withCredentials: true });
      source.onopen = () => {
        retry = 0;
        setStatus("open");
      };
      source.onerror = () => {
        source?.close();
        setStatus("closed");
        if (closed) return;
        const delay = Math.min(30_000, 1000 * 2 ** retry++);
        timer = setTimeout(connect, delay);
      };
      for (const type of types) {
        source.addEventListener(type, (msg) => {
          try {
            const event = JSON.parse((msg as MessageEvent<string>).data) as ProjectEvent;
            if (event.type === "presence") setPresence(event.users);
            handler.current(event);
          } catch {
            /* ignore malformed frames */
          }
        });
      }
    };
    connect();
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      source?.close();
    };
  }, [projectId, location.designId, location.versionId, enabled]);

  return { status, presence };
}
