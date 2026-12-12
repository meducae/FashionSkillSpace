"use client";
/**
 * Client cache of VersionDetail (immutable once created, so entries never go stale).
 * Used for timeline browsing, compare and conflict resolution.
 */
import { useEffect, useState } from "react";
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

export type Loadable<T> = { status: "idle" } | { status: "loading" } | { status: "ready"; data: T } | { status: "error"; error: unknown; retry?: () => void };

export function useVersionDetail(cache: VersionCache, id: string | null): Loadable<VersionDetail> {
  const [state, setState] = useState<Loadable<VersionDetail>>(() => {
    if (!id) return { status: "idle" };
    const hit = cache.peek(id);
    return hit ? { status: "ready", data: hit } : { status: "loading" };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) {
      setState({ status: "idle" });
      return;
    }
    const hit = cache.peek(id);
    if (hit) {
      setState({ status: "ready", data: hit });
      return;
    }
    let alive = true;
    setState({ status: "loading" });
    cache.load(id).then(
      (data) => alive && setState({ status: "ready", data }),
      (error) => alive && setState({ status: "error", error }),
    );
    return () => {
      alive = false;
    };
  }, [cache, id, attempt]);

  return state.status === "error" ? { ...state, retry: () => setAttempt((n) => n + 1) } : state;
}
