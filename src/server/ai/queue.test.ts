import { describe, expect, it } from "vitest";
import { AiQueue } from "./queue";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("AiQueue", () => {
  it("runs jobs one at a time in FIFO order with concurrency 1", async () => {
    const q = new AiQueue(1);
    const order: string[] = [];
    const a = deferred();
    const b = deferred();
    q.enqueue({
      id: "a",
      run: async () => {
        order.push("a:start");
        await a.promise;
        order.push("a:end");
      },
    });
    q.enqueue({
      id: "b",
      run: async () => {
        order.push("b:start");
        await b.promise;
        order.push("b:end");
      },
    });
    await tick();
    expect(q.position("a")).toBe(0);
    expect(q.position("b")).toBe(1);
    expect(order).toEqual(["a:start"]);
    a.resolve();
    await tick();
    await tick();
    expect(order).toEqual(["a:start", "a:end", "b:start"]);
    b.resolve();
    await tick();
    await tick();
    expect(q.stats()).toEqual({ running: 0, waiting: 0, concurrency: 1 });
  });

  it("honours concurrency 2", async () => {
    const q = new AiQueue(2);
    const started: string[] = [];
    const gate = deferred();
    for (const id of ["a", "b", "c"])
      q.enqueue({
        id,
        run: async () => {
          started.push(id);
          await gate.promise;
        },
      });
    await tick();
    expect(started).toEqual(["a", "b"]);
    expect(q.position("c")).toBe(1);
    gate.resolve();
  });

  it("cancels a waiting job without running it", async () => {
    const q = new AiQueue(1);
    const gate = deferred();
    let ranB = false;
    let cancelledB = false;
    q.enqueue({ id: "a", run: () => gate.promise });
    q.enqueue({ id: "b", run: async () => void (ranB = true), onCancelledWhileQueued: () => (cancelledB = true) });
    expect(q.cancel("b")).toBe("queued");
    expect(cancelledB).toBe(true);
    gate.resolve();
    await tick();
    await tick();
    expect(ranB).toBe(false);
    expect(q.cancel("b")).toBeNull();
  });

  it("aborts a running job through its signal", async () => {
    const q = new AiQueue(1);
    let aborted = false;
    q.enqueue({
      id: "a",
      run: (signal) =>
        new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => {
            aborted = true;
            resolve();
          });
        }),
    });
    await tick();
    expect(q.cancel("a")).toBe("running");
    await tick();
    expect(aborted).toBe(true);
  });

  it("keeps going after a job throws and reports positions to listeners", async () => {
    const q = new AiQueue(1);
    const seen: Array<Record<string, number>> = [];
    q.onChange((p) => seen.push(Object.fromEntries(p)));
    let ranB = false;
    q.enqueue({ id: "a", run: async () => Promise.reject(new Error("boom")) });
    q.enqueue({ id: "b", run: async () => void (ranB = true) });
    await tick();
    await tick();
    await tick();
    expect(ranB).toBe(true);
    expect(seen.some((s) => s.a === 0 && s.b === 1)).toBe(true);
  });

  it("rejects duplicate ids", () => {
    const q = new AiQueue(1);
    q.enqueue({ id: "a", run: () => new Promise(() => undefined) });
    expect(() => q.enqueue({ id: "a", run: async () => undefined })).toThrow(/already queued/);
  });
});
