"use client";
/**
 * Client cache of VersionDetail (immutable once created, so entries never go stale).
 * Used for timeline browsing, compare and conflict resolution.
 */
import type { VersionDetail } from "@/contracts/domain";
import { api } from "./api";

export class VersionCache {
  private details = new Map<string, VersionDetail>();
  private inflight = new Map<string, Promise<VersionDetail>>();

  seed(...details: (VersionDetail | null | undefined)[]) {
    for (const d of details) if (d) this.details.set(d.id, d);
  }

  peek(id: string): VersionDetail | undefined {
    return this.details.get(id);
  }

  load(id: string): Promise<VersionDetail> {
    const hit = this.details.get(id);
    if (hit) return Promise.resolve(hit);
    let p = this.inflight.get(id);
    if (!p) {
      p = api
        .getVersion(id)
        .then((d) => {
          this.details.set(id, d);
          return d;
        })
        .finally(() => this.inflight.delete(id));
      this.inflight.set(id, p);
    }
    return p;
  }
}
