"use client";
/** Data hooks for the AI components. Real state only: every value comes from /api/ai/** (or the specimen fixtures). */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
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
/* One run, followed live (external store per run: SSE → polling → final refetch) */
/* ------------------------------------------------------------------ */

interface RunSnapshot {
  detail: AiRunDetail | null;
  error: AiRequestError | null;
}

const EMPTY_RUN: RunSnapshot = { detail: null, error: null };

function asRequestError(err: unknown): AiRequestError {
  return err instanceof AiRequestError ? err : new AiRequestError("unknown", String(err), 0);
}

class RunStore {
  private snapshot: RunSnapshot = EMPTY_RUN;
  private listeners = new Set<() => void>();
  private unsubscribe: () => void = () => undefined;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private active = false;

  constructor(
    private readonly source: AiSource,
    readonly runId: string,
  ) {}

  /** Seed with a detail the caller already has (e.g. returned by start). Only fills an empty store. */
  seed(detail: AiRunDetail | null | undefined): this {
    if (detail && detail.run.id === this.runId && !this.snapshot.detail) this.snapshot = { detail, error: null };
    return this;
  }

  getSnapshot = (): RunSnapshot => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) this.start();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.stop();
    };
  };

  private emit(next: Partial<RunSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    for (const l of this.listeners) l();
  }

  private start() {
    this.active = true;
    const current = this.snapshot.detail;
    // A finished run can still change (a teammate accepts a proposal, pins a note): refetch once on mount.
    if (current && isTerminal(current.run.status)) void this.fetch();
    else if (current) this.follow();
    else void this.fetch().then((d) => d && !isTerminal(d.run.status) && this.follow());
  }

  private stop() {
    this.active = false;
    this.unsubscribe();
    this.unsubscribe = () => undefined;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
  }

  async fetch(): Promise<AiRunDetail | null> {
    try {
      const detail = await this.source.get(this.runId);
      this.emit({ detail, error: null });
      return detail;
    } catch (err) {
      const error = asRequestError(err);
      // Lost access (signed out, another person in this tab, removed from the project): drop the cached detail.
      const denied = error.status === 401 || error.status === 403 || error.status === 404;
      this.emit(denied ? { detail: null, error } : { error });
      return null;
    }
  }

  private poll() {
    if (!this.active) return;
    this.pollTimer = setTimeout(async () => {
      const d = await this.fetch();
      if (this.active && (!d || !isTerminal(d.run.status))) this.poll();
    }, 2000);
  }

  private follow() {
    this.unsubscribe();
    this.unsubscribe = this.source.subscribe(
      this.runId,
      (update) => {
        const detail = this.snapshot.detail;
        if (detail) this.emit({ detail: applyUpdate(detail, update) });
        if (isTerminal(update.status)) {
          this.unsubscribe();
          void this.fetch(); // output, proposals and the frozen context arrive with the final detail
        }
      },
      () => this.poll(),
    );
  }

  /** Local update after a mutation that returned fresh data (accept/reject/pin). */
  set(detail: AiRunDetail) {
    this.emit({ detail, error: null });
  }
}

const runStores = new WeakMap<AiSource, Map<string, RunStore>>();
function runStoreFor(source: AiSource, runId: string): RunStore {
  let map = runStores.get(source);
  if (!map) runStores.set(source, (map = new Map()));
  let store = map.get(runId);
  if (!store) map.set(runId, (store = new RunStore(source, runId)));
  return store;
}

const noopSubscribe = () => () => undefined;
const emptyRunSnapshot = () => EMPTY_RUN;

/**
 * Follow one run: the detail (seeded when you already have it, e.g. from start) plus live updates until it
 * ends. Works for runs that finished while nobody watched (loads by id).
 */
export function useAiRun(runId: string | null, initial?: AiRunDetail | null) {
  const source = useAiSource();
  const store = useMemo(() => (runId ? runStoreFor(source, runId).seed(initial) : null), [source, runId, initial]);
  const snapshot = useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? store.getSnapshot : emptyRunSnapshot,
    emptyRunSnapshot,
  );
  const refresh = useCallback(async () => {
    await store?.fetch();
  }, [store]);
  const setDetail = useCallback((detail: AiRunDetail) => store?.set(detail), [store]);
  return { detail: snapshot.detail, error: snapshot.error, refresh, setDetail };
}

/* ------------------------------------------------------------------ */
/* History and context preview (keyed results: stale data is never shown for a new key) */
/* ------------------------------------------------------------------ */

export function useRunHistory(
  filter: { projectId?: string; versionId?: string; briefId?: string; designId?: string; kind: AiRunDTO["kind"] } | null,
) {
  const source = useAiSource();
  const key = filter ? JSON.stringify(filter) : null;
  const [state, setState] = useState<{ key: string | null; runs: AiRunDTO[] | null; error: AiRequestError | null }>({
    key: null,
    runs: null,
    error: null,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    source
      .list({ ...(JSON.parse(key) as object), limit: 10 })
      .then((runs) => {
        if (!cancelled) setState({ key, runs, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ key, runs: null, error: asRequestError(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [key, source, version]);

  const current = state.key === key ? state : { runs: null, error: null };
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { runs: current.runs, error: current.error, loading: !!key && state.key !== key, reload };
}

export function useContextPreview(request: AiRunRequest | null) {
  const source = useAiSource();
  const key = useMemo(() => (request ? JSON.stringify(request) : null), [request]);
  const [state, setState] = useState<{ key: string | null; context: AiContextSummary | null; error: AiRequestError | null }>({
    key: null,
    context: null,
    error: null,
  });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      source
        .context(JSON.parse(key) as AiRunRequest)
        .then((context) => {
          if (!cancelled) setState({ key, context, error: null });
        })
        .catch((err: unknown) => {
          if (!cancelled) setState({ key, context: null, error: asRequestError(err) });
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, source]);

  const fresh = state.key === key;
  return { context: fresh ? state.context : null, error: fresh ? state.error : null, loading: !!key && !fresh };
}

/* ------------------------------------------------------------------ */
/* A shared one-second clock for elapsed timers                        */
/* ------------------------------------------------------------------ */

const clock = {
  now: 0,
  listeners: new Set<() => void>(),
  timer: null as ReturnType<typeof setInterval> | null,
  subscribe(listener: () => void) {
    clock.listeners.add(listener);
    if (!clock.timer) {
      clock.now = Date.now();
      clock.timer = setInterval(() => {
        clock.now = Date.now();
        for (const l of clock.listeners) l();
      }, 1000);
    }
    return () => {
      clock.listeners.delete(listener);
      if (clock.listeners.size === 0 && clock.timer) {
        clearInterval(clock.timer);
        clock.timer = null;
      }
    };
  },
  snapshot: () => clock.now,
};

/** Seconds since `since`, ticking once a second while `active`. */
export function useElapsed(since: string | null, active: boolean): number | null {
  const now = useSyncExternalStore(active ? clock.subscribe : noopSubscribe, clock.snapshot, () => 0);
  if (!since || !now) return null;
  const start = Date.parse(since);
  return Number.isFinite(start) ? Math.max(0, Math.round((now - start) / 1000)) : null;
}
