"use client";
/**
 * useProjectEvents — live project events over SSE (architecture §7). OWNER: atelier-platform.
 *
 *   const { status, presence } = useProjectEvents(projectId, {
 *     location: { designId, versionId },        // where the viewer is (members show in presence)
 *     onEvent: (e) => { if (e.type === "version.created") refetchVersions(); },
 *   });
 *
 * - One EventSource per project; it reconnects by itself (server sends `retry: 3000`).
 * - Location changes after connect are sent with POST /presence (no reconnect).
 * - `onEvent` may change every render; the latest callback is used.
 * - status: "connecting" | "open" | "closed" (access lost / not found) | "error" (temporarily down).
 * State is only set from EventSource callbacks (never synchronously inside an effect).
 */
import { useEffect, useRef, useState } from "react";
import type { PresenceUser, ProjectEvent, ProjectEventType } from "@/contracts/realtime";
import { api } from "./api";

const EVENT_TYPES: ProjectEventType[] = [
  "presence",
  "version.created",
  "design.updated",
  "note.created",
  "note.updated",
  "review.updated",
  "ai.run.updated",
];

export type ProjectEventsStatus = "connecting" | "open" | "closed" | "error";

export interface UseProjectEventsOptions {
  location?: { designId: string | null; versionId: string | null } | null;
  onEvent?: (event: ProjectEvent) => void;
  enabled?: boolean;
}

interface ConnectionState {
  key: string;
  status: ProjectEventsStatus;
  presence: PresenceUser[];
}

const NO_PRESENCE: PresenceUser[] = [];

export function useProjectEvents(projectId: string | null | undefined, options: UseProjectEventsOptions = {}) {
  const { location = null, onEvent, enabled = true } = options;
  const key = projectId && enabled ? projectId : "";
  // State is tagged with the connection it belongs to; a new connection starts from "connecting" by derivation.
  const [state, setState] = useState<ConnectionState>({ key: "", status: "connecting", presence: NO_PRESENCE });
  const onEventRef = useRef(onEvent);
  const locationRef = useRef(location);
  const connectedRef = useRef(false);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!key || typeof EventSource === "undefined") return;
    const initial = locationRef.current;
    const params = new URLSearchParams();
    if (initial?.designId) params.set("designId", initial.designId);
    if (initial?.versionId) params.set("versionId", initial.versionId);
    const query = params.toString();
    const source = new EventSource(`/api/projects/${encodeURIComponent(key)}/events${query ? `?${query}` : ""}`);
    const update = (patch: Partial<ConnectionState>) =>
      setState((prev) => ({ ...(prev.key === key ? prev : { key, status: "connecting", presence: NO_PRESENCE }), ...patch, key }));

    const handle = (e: MessageEvent<string>) => {
      let event: ProjectEvent;
      try {
        event = JSON.parse(e.data) as ProjectEvent;
      } catch {
        return;
      }
      if (event.type === "presence") update({ presence: event.users });
      onEventRef.current?.(event);
    };
    for (const type of EVENT_TYPES) source.addEventListener(type, handle as EventListener);
    source.onopen = () => {
      connectedRef.current = true;
      update({ status: "open" });
    };
    source.onerror = () => {
      connectedRef.current = false;
      // readyState CLOSED = the server refused (404/401) or access was revoked; CONNECTING = auto-retry.
      update({ status: source.readyState === EventSource.CLOSED ? "closed" : "error" });
    };
    return () => {
      connectedRef.current = false;
      for (const type of EVENT_TYPES) source.removeEventListener(type, handle as EventListener);
      source.close();
    };
  }, [key]);

  // Location updates after connect (debounced; no reconnect).
  const designId = location?.designId ?? null;
  const versionId = location?.versionId ?? null;
  useEffect(() => {
    const previous = locationRef.current;
    locationRef.current = designId || versionId ? { designId, versionId } : null;
    if (!key || !connectedRef.current) return;
    if (previous?.designId === designId && previous?.versionId === versionId) return;
    const timer = setTimeout(() => {
      api.projects.presence(key, { designId, versionId }).catch(() => undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [key, designId, versionId]);

  const current = state.key === key ? state : { status: "connecting" as const, presence: NO_PRESENCE };
  return { status: key ? current.status : ("closed" as ProjectEventsStatus), presence: key ? current.presence : NO_PRESENCE };
}
