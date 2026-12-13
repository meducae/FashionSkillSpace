/**
 * Service context: everything a service needs, injected so scripts (seed) and tests can control the
 * database, blob store, clock and event sink. Route handlers use getContext(). OWNER: atelier-platform.
 */
import type { ProjectEvent } from "@/contracts/realtime";
import { getDb, type Db } from "./db";
import { publishProjectEvent } from "./realtime/bus";
import { getBlobStore, type BlobStore } from "./storage/blobs";

export interface Ctx {
  db: Db;
  blobs: BlobStore;
  /** Clock — the seed back-dates history through it; tests freeze it. */
  now(): Date;
  /** Realtime sink (the in-memory bus in the server; a no-op or recorder in scripts/tests). */
  publish(event: ProjectEvent): void;
  /** Rows created through this context are demo data (seed importer). */
  seed?: boolean;
}

/** The acting user. Services re-check every permission from the database; never trust more than the id. */
export interface Actor {
  id: string;
}

export function getContext(): Ctx {
  return { db: getDb(), blobs: getBlobStore(), now: () => new Date(), publish: publishProjectEvent };
}

export const iso = (ctx: Ctx) => ctx.now().toISOString();
