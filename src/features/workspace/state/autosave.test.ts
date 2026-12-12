import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { createInitialState } from "@/lib/design-state";
import { DraftSaver, type DraftStatus } from "./autosave";
import { setPartFields } from "./edits";

const s0 = (): DesignState => createInitialState({ assetId: "dress", blobHash: "d".repeat(64) });
const edit = (n: number) => setPartFields(s0(), "p0", { roughness: n });

function setup(overrides: Partial<ConstructorParameters<typeof DraftSaver>[0]> = {}) {
  const statuses: DraftStatus[] = [];
  const save = vi.fn(async (state: DesignState, base: string | null) => {
    void state;
    void base;
    return { updatedAt: "2026-12-13T10:00:00.000Z" };
  });
  const discard = vi.fn(async () => {});
  const saver = new DraftSaver({ save, discard, onStatus: (s) => statuses.push(s), debounceMs: 1000, ...overrides });
  return { saver, save, discard, statuses, last: () => statuses[statuses.length - 1] };
}

describe("DraftSaver", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("debounces a burst of edits into one save of the latest state", async () => {
    const { saver, save, last } = setup();
    for (let i = 1; i <= 5; i++) saver.update(edit(i / 10), "v1", false);
    expect(last()).toEqual({ kind: "unsaved" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]![0].parts.p0?.roughness).toBe(0.5);
    expect(last()).toEqual({ kind: "saved", at: "2026-12-13T10:00:00.000Z" });
  });

  it("never runs two saves at once; edits during a save are saved next", async () => {
    let resolveFirst: (v: { updatedAt: string }) => void = () => {};
    const save = vi
      .fn()
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValue({ updatedAt: "t2" });
    const { saver, last } = setup({ save });
    saver.update(edit(0.1), "v1", false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(last()).toEqual({ kind: "saving" });
    saver.update(edit(0.2), "v1", false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
    resolveFirst({ updatedAt: "t1" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]![0].parts.p0?.roughness).toBe(0.2);
    expect(last()).toEqual({ kind: "saved", at: "t2" });
  });

  it("goes offline on network failure and saves when back online", async () => {
    const save = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue({ updatedAt: "t3" });
    const { saver, last } = setup({ save });
    saver.update(edit(0.3), "v1", false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(last()).toEqual({ kind: "offline" });
    saver.setOnline(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(last()).toEqual({ kind: "saved", at: "t3" });
  });

  it("reports server errors with their code and keeps the state for retry", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("nope"), { code: "forbidden", status: 403 }))
      .mockResolvedValue({ updatedAt: "t4" });
    const { saver, last } = setup({ save });
    saver.update(edit(0.4), "v1", false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(last()).toEqual({ kind: "error", code: "forbidden" });
    saver.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(last()).toEqual({ kind: "saved", at: "t4" });
  });

  it("returning to the base version discards the server draft", async () => {
    const { saver, discard, save, last } = setup({ hasServerDraft: true, serverDraftAt: "t0" });
    expect(saver.current).toEqual({ kind: "saved", at: "t0" });
    saver.update(s0(), "v1", true);
    expect(last()).toEqual({ kind: "clean" });
    await vi.advanceTimersByTimeAsync(1000);
    expect(discard).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });

  it("clean without a server draft does nothing", async () => {
    const { saver, discard, save } = setup();
    saver.update(s0(), "v1", true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(discard).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it("flush() waits for a request in flight and then sends the edits made meanwhile", async () => {
    let resolveFirst: (v: { updatedAt: string }) => void = () => {};
    const save = vi
      .fn()
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValue({ updatedAt: "t2" });
    const { saver } = setup({ save });
    saver.update(edit(0.1), "v1", false);
    await vi.advanceTimersByTimeAsync(1000); // first PUT in flight
    saver.update(edit(0.2), "v1", false); // edit during the request
    const flushed = saver.flush();
    resolveFirst({ updatedAt: "t1" });
    await flushed;
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]![0].parts.p0?.roughness).toBe(0.2);
    expect(saver.hasUnsavedChanges).toBe(false);
  });

  it("close() stops reporting but still drains pending edits", async () => {
    const { saver, save, statuses } = setup();
    saver.update(edit(0.7), "v1", false);
    const before = statuses.length;
    await saver.close();
    expect(save).toHaveBeenCalledTimes(1);
    expect(statuses.length).toBe(before);
  });

  it("an edit while offline does not cancel the reconnection probe", async () => {
    const save = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue({ updatedAt: "t5" });
    const { saver, last } = setup({ save });
    saver.update(edit(0.1), "v1", false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(last()).toEqual({ kind: "offline" });
    saver.update(edit(0.2), "v1", false); // would have cleared a shared timer
    await vi.advanceTimersByTimeAsync(9000);
    expect(save).toHaveBeenCalledTimes(2);
    expect(last()).toEqual({ kind: "saved", at: "t5" });
  });

  it("flush() saves immediately", async () => {
    const { saver, save } = setup();
    saver.update(edit(0.6), "v1", false);
    await saver.flush();
    expect(save).toHaveBeenCalledTimes(1);
  });
});
