/**
 * In-memory realtime bus + presence registry (architecture §7). OWNER: atelier-platform.
 * A `globalThis` singleton: one Node process serves every route module (and survives dev HMR).
 * Events carry ids only — subscribers refetch through authorised queries, so the bus never leaks content.
 *
 *   publishProjectEvent(event)            any server code (platform services, the AI runner)
 *   subscribeProject(projectId, listener) the SSE route
 *   joinPresence / movePresence / leavePresence
 */
import type { PresenceUser, ProjectEvent } from "@/contracts/realtime";

type Listener = (event: ProjectEvent) => void;

interface PresenceEntry {
  connectionId: string;
  user: PresenceUser;
}

interface BusState {
  listeners: Map<string, Set<Listener>>;
  presence: Map<string, Map<string, PresenceEntry>>;
}

const holder = globalThis as typeof globalThis & { __atelierBus?: BusState };
const bus: BusState = (holder.__atelierBus ??= { listeners: new Map(), presence: new Map() });

export function publishProjectEvent(event: ProjectEvent): void {
  const listeners = bus.listeners.get(event.projectId);
  if (!listeners) return;
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch (err) {
      console.error("[realtime] listener failed", err);
    }
  }
}

export function subscribeProject(projectId: string, listener: Listener): () => void {
  let set = bus.listeners.get(projectId);
  if (!set) bus.listeners.set(projectId, (set = new Set()));
  set.add(listener);
  return () => {
    const current = bus.listeners.get(projectId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) bus.listeners.delete(projectId);
  };
}

/** Current presence, one entry per user (several tabs collapse to the most recently active one). */
export function presenceFor(projectId: string): PresenceUser[] {
  const entries = bus.presence.get(projectId);
  if (!entries) return [];
  const byUser = new Map<string, PresenceUser>();
  for (const { user } of entries.values()) {
    const seen = byUser.get(user.userId);
    if (!seen || seen.since < user.since) byUser.set(user.userId, user);
  }
  return [...byUser.values()].sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0));
}

function broadcastPresence(projectId: string) {
  publishProjectEvent({ type: "presence", projectId, users: presenceFor(projectId) });
}

export function joinPresence(projectId: string, connectionId: string, user: PresenceUser): void {
  let entries = bus.presence.get(projectId);
  if (!entries) bus.presence.set(projectId, (entries = new Map()));
  entries.set(connectionId, { connectionId, user });
  broadcastPresence(projectId);
}

/** Update where a user is (design / version) on every connection they hold in this project. */
export function movePresence(
  projectId: string,
  userId: string,
  location: PresenceUser["location"],
  at: string = new Date().toISOString(),
): boolean {
  const entries = bus.presence.get(projectId);
  if (!entries) return false;
  let moved = false;
  for (const entry of entries.values()) {
    if (entry.user.userId !== userId) continue;
    entry.user = { ...entry.user, location, since: at };
    moved = true;
  }
  if (moved) broadcastPresence(projectId);
  return moved;
}

export function leavePresence(projectId: string, connectionId: string): void {
  const entries = bus.presence.get(projectId);
  if (!entries || !entries.delete(connectionId)) return;
  if (entries.size === 0) bus.presence.delete(projectId);
  broadcastPresence(projectId);
}

/* Connection budget (security review F8): per client key and global caps on open SSE streams. */
const connections = (globalThis as typeof globalThis & { __atelierSse?: Map<string, number> }).__atelierSse ??= new Map();
export const SSE_LIMITS = { perClient: 8, perProjectAnonymous: 200, global: 2000 };

/** Reserve a stream slot; returns a release function, or null when a cap is reached. */
export function reserveConnection(keys: string[]): (() => void) | null {
  const total = connections.get("*") ?? 0;
  if (total >= SSE_LIMITS.global) return null;
  for (const key of keys) {
    const limit = key.startsWith("anon:") ? SSE_LIMITS.perProjectAnonymous : SSE_LIMITS.perClient;
    if ((connections.get(key) ?? 0) >= limit) return null;
  }
  for (const key of [...keys, "*"]) connections.set(key, (connections.get(key) ?? 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const key of [...keys, "*"]) {
      const n = (connections.get(key) ?? 1) - 1;
      if (n <= 0) connections.delete(key);
      else connections.set(key, n);
    }
  };
}

/** Test helper: number of live subscribers for a project. */
export function listenerCount(projectId: string): number {
  return bus.listeners.get(projectId)?.size ?? 0;
}
