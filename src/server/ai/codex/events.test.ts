import { describe, expect, it } from "vitest";
import { interpretEvent, JsonlSplitter } from "./events";

describe("interpretEvent", () => {
  it("maps the codex-cli 0.171 event stream", () => {
    expect(interpretEvent({ type: "thread.started", thread_id: "t1" })).toEqual({ kind: "thread_started", threadId: "t1" });
    expect(interpretEvent({ type: "turn.started" })).toEqual({ kind: "turn_started" });
    expect(interpretEvent({ type: "item.started", item: { id: "item_0", type: "reasoning" } })).toEqual({
      kind: "reasoning",
      itemId: "item_0",
    });
    expect(interpretEvent({ type: "item.started", item: { id: "item_1", type: "agent_message", text: "" } })).toBeNull();
    expect(interpretEvent({ type: "item.completed", item: { id: "item_1", type: "agent_message", text: "{}" } })).toEqual({
      kind: "message",
      text: "{}",
    });
    expect(
      interpretEvent({ type: "turn.completed", usage: { input_tokens: 10, cached_input_tokens: 2, output_tokens: 5 } }),
    ).toEqual({ kind: "turn_completed", usage: { inputTokens: 10, cachedInputTokens: 2, outputTokens: 5, reasoningOutputTokens: 0 } });
    expect(interpretEvent({ type: "turn.failed", error: { message: "boom" } })).toEqual({ kind: "turn_failed", message: "boom" });
    expect(interpretEvent({ type: "something.new" })).toBeNull();
    expect(interpretEvent("nope")).toBeNull();
  });

  it("separates Codex's own reconnect attempts from errors and config warnings", () => {
    expect(interpretEvent({ type: "error", message: "Reconnecting... 2/5 (unexpected status 401)" })).toMatchObject({
      kind: "reconnecting",
      attempt: 2,
      of: 5,
    });
    expect(interpretEvent({ type: "error", message: "fatal" })).toEqual({ kind: "error", message: "fatal" });
    expect(
      interpretEvent({ type: "item.completed", item: { id: "item_0", type: "error", message: "`[features].x` is deprecated" } }),
    ).toEqual({ kind: "warning", message: "`[features].x` is deprecated" });
  });

  it("flags tool items (tools are disabled, so these must be visible)", () => {
    expect(interpretEvent({ type: "item.started", item: { id: "i", type: "command_execution" } })).toEqual({
      kind: "tool",
      itemType: "command_execution",
    });
  });
});

describe("JsonlSplitter", () => {
  it("handles lines split across chunks and non-JSON lines", () => {
    const s = new JsonlSplitter();
    expect(s.push('{"type":"turn.sta')).toEqual([]);
    expect(s.push('rted"}\nnot json\n{"a":1}')).toEqual([{ event: { type: "turn.started" } }, { raw: "not json" }]);
    expect(s.end()).toEqual([{ event: { a: 1 } }]);
    expect(s.end()).toEqual([]);
  });
});
