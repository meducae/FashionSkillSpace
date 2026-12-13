/**
 * In-process AI run queue (architecture §6: concurrency 1–2). A `globalThis` singleton so dev HMR and every
 * route module share one queue in the single Node process. Jobs own their own persistence; the queue only
 * schedules, reports positions and propagates cancellation. OWNER: atelier-ai.
 */

export interface QueueJob {
  id: string;
  /** Runs the job. Must settle; must honour `signal` (cancellation). */
  run: (signal: AbortSignal) => Promise<void>;
  /** Called if the job is cancelled while still waiting (it will never run). */
  onCancelledWhileQueued?: () => void;
}

type QueueListener = (positions: Map<string, number>) => void;

export class AiQueue {
  private readonly waiting: QueueJob[] = [];
  private readonly running = new Map<string, AbortController>();
  private readonly listeners = new Set<QueueListener>();

  constructor(private concurrency: number) {}

  setConcurrency(n: number): void {
    this.concurrency = Math.max(1, Math.floor(n));
    this.pump();
  }

  /** Enqueue; returns the 0-based position (0 = starting now). */
  enqueue(job: QueueJob): number {
    if (this.running.has(job.id) || this.waiting.some((j) => j.id === job.id)) {
      throw new Error(`job ${job.id} is already queued`);
    }
    this.waiting.push(job);
    const position = this.waiting.length - 1 + Math.max(0, this.running.size - this.concurrency + 1);
    this.pump();
    return this.running.has(job.id) ? 0 : Math.max(1, position);
  }

  /** "queued": removed before it ran · "running": abort signalled · null: unknown/finished. */
  cancel(id: string): "queued" | "running" | null {
    const index = this.waiting.findIndex((j) => j.id === id);
    if (index >= 0) {
      const [job] = this.waiting.splice(index, 1);
      job.onCancelledWhileQueued?.();
      this.notify();
      return "queued";
    }
    const controller = this.running.get(id);
    if (controller) {
      controller.abort();
      return "running";
    }
    return null;
  }

  /** 0 = running, n ≥ 1 = jobs ahead + 1, null = not in the queue. */
  position(id: string): number | null {
    if (this.running.has(id)) return 0;
    const index = this.waiting.findIndex((j) => j.id === id);
    return index >= 0 ? index + 1 : null;
  }

  /** Ids of every job this process owns (running or waiting). */
  ids(): Set<string> {
    return new Set([...this.running.keys(), ...this.waiting.map((j) => j.id)]);
  }

  stats(): { running: number; waiting: number; concurrency: number } {
    return { running: this.running.size, waiting: this.waiting.length, concurrency: this.concurrency };
  }

  onChange(listener: QueueListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    if (this.listeners.size === 0) return;
    const positions = new Map<string, number>();
    for (const id of this.running.keys()) positions.set(id, 0);
    this.waiting.forEach((job, i) => positions.set(job.id, i + 1));
    for (const listener of this.listeners) {
      try {
        listener(positions);
      } catch (err) {
        console.error("[ai.queue] listener failed", err);
      }
    }
  }

  private pump(): void {
    while (this.running.size < this.concurrency && this.waiting.length > 0) {
      const job = this.waiting.shift()!;
      const controller = new AbortController();
      this.running.set(job.id, controller);
      void Promise.resolve()
        .then(() => job.run(controller.signal))
        .catch((err) => console.error(`[ai.queue] job ${job.id} threw`, err))
        .finally(() => {
          this.running.delete(job.id);
          this.pump();
          this.notify();
        });
    }
    this.notify();
  }
}

const holder = globalThis as typeof globalThis & { __atelierAiQueue?: AiQueue };

export function getAiQueue(concurrency: number): AiQueue {
  if (!holder.__atelierAiQueue) holder.__atelierAiQueue = new AiQueue(concurrency);
  else if (holder.__atelierAiQueue.stats().concurrency !== concurrency) holder.__atelierAiQueue.setConcurrency(concurrency);
  return holder.__atelierAiQueue;
}
