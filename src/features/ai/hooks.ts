"use client";
/** Data hooks for the AI components. Real state only: every value comes from /api/ai/** (or the specimen fixtures). */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { AiRunDTO } from "@/contracts/domain";
import type { AiContextSummary, AiHealth, AiRunDetail, AiRunRequest } from "./api-types";
import { applyUpdate, isTerminal } from "./run-update";
import { AiRequestError, useAiSource, type AiSource } from "./source";

/* ------------------------------------------------------------------ */
/* Health (shared across every AI component on the page)               */
/* ------------------------------------------------------------------ */

export type AiAvailability = "loading" | "available" | "unavailable" | "error";

export interface AiHealthState {
  status: AiAvailability;
  health: AiHealth | null;
  /** Error code explaining unavailability (ai.json → unavailable.reasons.*). */
  reason: string | null;
  retryAt: string | null;
  checking: boolean;
}

const HEALTH_TTL_MS = 30_000;

class HealthStore {
  private state: AiHealthState = { status: "loading", health: null, reason: null, retryAt: null, checking: false };
  private listeners = new Set<() => void>();
  private fetchedAt = 0;
  private inflight: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly source: AiSource) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (Date.now() - this.fetchedAt > HEALTH_TTL_MS) void this.load(false);
    return () => {
      this.listeners.delete(listener);
    };
  };

  snapshot = () => this.state;

  private set(next: Partial<AiHealthState>) {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  private schedule(retryAt: string | null) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!retryAt) return;
    const wait = Date.parse(retryAt) - Date.now() + 3000;
    // Re-check automatically when the usage limit resets (only within a day; timers beyond are pointless).
    if (wait > 0 && wait < 86_400_000) this.timer = setTimeout(() => void this.load(true), wait);
  }

  load(force: boolean): Promise<void> {
    if (this.inflight) return this.inflight;
    this.set({ checking: true });
    this.inflight = this.source
      .health(force)
      .then((health) => {
        this.fetchedAt = Date.now();
        this.set({
          status: health.status,
          health,
          reason: health.reason,
          retryAt: health.retryAt,
          checking: false,
        });
        this.schedule(health.retryAt);
      })
      .catch((err: unknown) => {
        this.fetchedAt = Date.now();
        const code = err instanceof AiRequestError ? err.code : "unknown";
        this.set({ status: "error", reason: code, checking: false });
      })
      .finally(() => {
        this.inflight = null;
      });
    return this.inflight;
  }

  /** A run start learned that AI is unavailable (e.g. 503 usage_limited): tell every component at once. */
  markUnavailable(reason: string, retryAt: string | null) {
    this.fetchedAt = Date.now();
    this.set({ status: "unavailable", reason, retryAt });
    this.schedule(retryAt);
  }
}

const stores = new WeakMap<AiSource, HealthStore>();
function storeFor(source: AiSource): HealthStore {
  let store = stores.get(source);
  if (!store) stores.set(source, (store = new HealthStore(source)));
  return store;
}

const SERVER_SNAPSHOT: AiHealthState = { status: "loading", health: null, reason: null, retryAt: null, checking: false };

export function useAiHealth(): AiHealthState & { refresh: () => Promise<void>; markUnavailable: (reason: string, retryAt: string | null) => void } {
  const source = useAiSource();
  const store = storeFor(source);
  const state = useSyncExternalStore(store.subscribe, store.snapshot, () => SERVER_SNAPSHOT);
  const refresh = useCallback(() => store.load(true), [store]);
  const markUnavailable = useCallback((reason: string, retryAt: string | null) => store.markUnavailable(reason, retryAt), [store]);
  return { ...state, refresh, markUnavailable };
}

/** Error codes that mean "AI as a whole is unavailable right now" (as opposed to this one run failing). */
export const UNAVAILABLE_CODES: ReadonlySet<string> = new Set(["ai_disabled", "codex_missing", "auth_required", "usage_limited"]);

/* ------------------------------------------------------------------ */
/* One run, followed live                                              */
/* ------------------------------------------------------------------ */

export function useAiRun(runId: string | null, initial?: AiRunDetail | null) {
  const source = useAiSource();
  const [detail, setDetail] = useState<AiRunDetail | null>(initial && initial.run.id === runId ? initial : null);
  const [error, setError] = useState<AiRequestError | null>(null);
  const initialRef = useRef(initial);
  initialRef.current = initial;

  useEffect(() => {
    if (!runId) {
      setDetail(null);
      setError(null);
      return;
    }
    let cancelled = false;
    let unsubscribe: () => void = () => undefined;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;

    const fetchDetail = async (): Promise<AiRunDetail | null> => {
      try {
        const d = await source.get(runId);
        if (!cancelled) {
          setDetail(d);
          setError(null);
        }
        return d;
      } catch (err) {
        if (!cancelled) setError(err instanceof AiRequestError ? err : new AiRequestError("unknown", String(err), 0));
        return null;
      }
    };
    const poll = () => {
      pollTimer = setTimeout(async () => {
        const d = await fetchDetail();
        if (!cancelled && (!d || !isTerminal(d.run.status))) poll();
      }, 2000);
    };
    const follow = () => {
      unsubscribe();
      unsubscribe = source.subscribe(
        runId,
        (update) => {
          if (cancelled) return;
          setDetail((prev) => (prev ? applyUpdate(prev, update) : prev));
          if (isTerminal(update.status)) {
            unsubscribe();
            void fetchDetail(); // output, proposals, context arrive with the final detail
          }
        },
        () => {
          if (!cancelled) poll();
        },
      );
    };

    const seed = initialRef.current;
    if (seed && seed.run.id === runId) {
      setDetail(seed);
      if (!isTerminal(seed.run.status)) follow();
    } else {
      setDetail(null);
      void fetchDetail().then((d) => {
        if (!cancelled && d && !isTerminal(d.run.status)) follow();
      });
    }
    return () => {
      cancelled = true;
      unsubscribe();
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [runId, source]);

  const refresh = useCallback(async () => {
    if (!runId) return;
    try {
      setDetail(await source.get(runId));
    } catch (err) {
      setError(err instanceof AiRequestError ? err : new AiRequestError("unknown", String(err), 0));
    }
  }, [runId, source]);

  return { detail, error, refresh, setDetail };
}

/* ------------------------------------------------------------------ */
/* History and context preview                                         */
/* ------------------------------------------------------------------ */

export function useRunHistory(filter: { versionId?: string; briefId?: string; designId?: string; kind: AiRunDTO["kind"] } | null) {
  const source = useAiSource();
  const [runs, setRuns] = useState<AiRunDTO[] | null>(null);
  const [error, setError] = useState<AiRequestError | null>(null);
  const key = filter ? JSON.stringify(filter) : null;

  const load = useCallback(async () => {
    if (!key) return;
    try {
      setRuns(await source.list({ ...(JSON.parse(key) as object), limit: 10 }));
      setError(null);
    } catch (err) {
      setError(err instanceof AiRequestError ? err : new AiRequestError("unknown", String(err), 0));
    }
  }, [key, source]);

  useEffect(() => {
    setRuns(null);
    void load();
  }, [load]);

  return { runs, error, reload: load };
}

export function useContextPreview(request: AiRunRequest | null) {
  const source = useAiSource();
  const [context, setContext] = useState<AiContextSummary | null>(null);
  const [error, setError] = useState<AiRequestError | null>(null);
  const [loading, setLoading] = useState(false);
  const key = useMemo(() => (request ? JSON.stringify(request) : null), [request]);

  useEffect(() => {
    if (!key) {
      setContext(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      source
        .context(JSON.parse(key) as AiRunRequest)
        .then((c) => {
          if (!cancelled) {
            setContext(c);
            setError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(err instanceof AiRequestError ? err : new AiRequestError("unknown", String(err), 0));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, source]);

  return { context, error, loading };
}

/** Seconds since `since`, ticking once a second while `active`. */
export function useElapsed(since: string | null, active: boolean): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  if (!since) return null;
  const start = Date.parse(since);
  return Number.isFinite(start) ? Math.max(0, Math.round((now - start) / 1000)) : null;
}
