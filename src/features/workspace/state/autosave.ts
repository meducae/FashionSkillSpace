/**
 * Private draft autosave for the working copy (one draft per user × design × alternative, stored by the platform).
 *
 * - Debounced: rapid edits (slider drags) produce one request.
 * - Sequential: never two requests in flight; the latest state always wins.
 * - Honest status for the top bar: clean · unsaved · saving · saved · offline · error. Nothing is "saved" until the
 *   server says so.
 * - Offline: network failures park the latest state and retry when the browser comes back online (or on retry()).
 * - When the working copy returns to the version it is based on, the server draft is discarded instead.
 */
import type { DesignState } from "@/contracts/design-state";

export type DraftStatus =
  | { kind: "clean" }
  | { kind: "unsaved" }
  | { kind: "saving" }
  | { kind: "saved"; at: string }
  | { kind: "offline" }
  | { kind: "error"; code: string };

export interface DraftSaverDeps {
  save(state: DesignState, baseVersionId: string | null): Promise<{ updatedAt: string }>;
  discard(): Promise<void>;
  onStatus(status: DraftStatus): void;
  debounceMs?: number;
  /** Whether a server draft exists when the saver starts (from the page bootstrap). */
  hasServerDraft?: boolean;
  /** Last server draft timestamp, shown as "Draft saved" until the next edit. */
  serverDraftAt?: string | null;
}

interface Job {
  state: DesignState;
  baseVersionId: string | null;
  clean: boolean;
}

export const DRAFT_DEBOUNCE_MS = 1200;

/** fetch() rejects with a TypeError on network failure; our API client marks offline errors with `offline`. */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (error && typeof error === "object") {
    const e = error as { name?: string; offline?: boolean; status?: number };
    if (e.offline || e.name === "NetworkError" || e.name === "AbortError") return true;
    if (e.status === 0) return true;
  }
  return false;
}

function errorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof (error as { code: unknown }).code === "string")
    return (error as { code: string }).code;
  return "unknown";
}

export class DraftSaver {
  private pending: Job | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Separate from the debounce timer so a new edit can never cancel the offline probe. */
  private probe: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<boolean> | null = null;
  private online = true;
  /** No status is reported after close (the component moved on); pending work is still drained. */
  private closed = false;
  private hasServerDraft: boolean;
  private status: DraftStatus;
  private readonly debounceMs: number;

  constructor(private readonly deps: DraftSaverDeps) {
    this.debounceMs = deps.debounceMs ?? DRAFT_DEBOUNCE_MS;
    this.hasServerDraft = !!deps.hasServerDraft;
    this.status =
      this.hasServerDraft && deps.serverDraftAt ? { kind: "saved", at: deps.serverDraftAt } : { kind: "clean" };
  }

  get current(): DraftStatus {
    return this.status;
  }

  private emit(status: DraftStatus) {
    this.status = status;
    if (!this.closed) this.deps.onStatus(status);
  }

  /** Call on every change of the working copy. `clean` = identical to the version it is based on. */
  update(state: DesignState, baseVersionId: string | null, clean: boolean) {
    if (this.closed) return;
    if (clean) {
      // Back to the version itself: nothing can be lost. A stale server draft is discarded in the background.
      this.emit({ kind: "clean" });
      if (!this.hasServerDraft && !this.inFlight) {
        this.pending = null;
        this.clearTimer();
        return;
      }
    } else {
      this.emit(this.online ? { kind: "unsaved" } : { kind: "offline" });
    }
    this.pending = { state, baseVersionId, clean };
    this.schedule(this.debounceMs);
  }

  /**
   * Persist now (before "Save version", on page hide, on leaving the lane): waits for a request in flight, then
   * sends whatever is still pending, until nothing is left or the network/server refuses (then it stays parked).
   */
  async flush(): Promise<void> {
    this.clearTimer();
    for (let guard = 0; guard < 8; guard++) {
      if (this.inFlight) {
        await this.inFlight;
        continue;
      }
      if (!this.pending) return;
      if (!(await this.run())) return;
    }
  }

  /** Manual retry from the error/offline state. */
  retry() {
    this.online = true;
    this.schedule(0);
  }

  setOnline(online: boolean) {
    this.online = online;
    if (online && this.pending) this.schedule(0);
    else if (!online && this.pending) this.emit({ kind: "offline" });
  }

  /** The working copy was turned into a version (or the draft was otherwise consumed): nothing left to save. */
  markConsumed() {
    this.pending = null;
    this.clearTimer();
    this.hasServerDraft = false;
    this.emit({ kind: "clean" });
  }

  /** True while there are changes the server does not have yet. */
  get hasUnsavedChanges(): boolean {
    return (this.pending !== null && !this.pending.clean) || this.inFlight !== null;
  }

  /** Stop reporting and scheduling, but drain pending work in the background. */
  close(): Promise<void> {
    this.closed = true;
    if (this.probe !== null) clearTimeout(this.probe);
    this.probe = null;
    return this.flush();
  }

  /** @deprecated use close(); kept for callers that only need to stop timers. */
  dispose() {
    void this.close();
  }

  private clearTimer() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(ms: number) {
    if (this.closed) return;
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run();
    }, ms);
  }

  private armProbe() {
    if (this.probe !== null || this.closed) return;
    // Probe again later even without an `online` event (captive portals, flaky Wi-Fi).
    this.probe = setTimeout(() => {
      this.probe = null;
      this.online = true;
      if (this.pending) void this.run();
    }, 8000);
  }

  /** Send the pending job. Resolves true when it was accepted (or there was nothing to do). */
  private run(): Promise<boolean> {
    if (this.inFlight || !this.pending) return Promise.resolve(true);
    if (!this.online) {
      this.emit({ kind: "offline" });
      this.armProbe();
      return Promise.resolve(false);
    }
    const job = this.pending;
    this.pending = null;
    if (!job.clean) this.emit({ kind: "saving" });
    const request = this.send(job).finally(() => {
      this.inFlight = null;
    });
    this.inFlight = request;
    return request.then((ok) => {
      const next = this.pending as Job | null;
      if (ok && next) {
        if (!next.clean) this.emit({ kind: "unsaved" });
        this.schedule(this.debounceMs);
      }
      return ok;
    });
  }

  private async send(job: Job): Promise<boolean> {
    try {
      if (job.clean) {
        if (this.hasServerDraft) await this.deps.discard();
        this.hasServerDraft = false;
        if (!this.pending) this.emit({ kind: "clean" });
      } else {
        const { updatedAt } = await this.deps.save(job.state, job.baseVersionId);
        this.hasServerDraft = true;
        if (!this.pending) this.emit({ kind: "saved", at: updatedAt });
      }
      return true;
    } catch (error) {
      // Keep the newest state: a newer pending job (edits made during the request) supersedes the failed one.
      this.pending ??= job;
      if (isNetworkError(error)) {
        this.online = false;
        this.emit({ kind: "offline" });
        this.armProbe();
      } else {
        this.emit({ kind: "error", code: errorCode(error) });
      }
      return false;
    }
  }
}
