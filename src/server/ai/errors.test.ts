import { describe, expect, it } from "vitest";
import { classifyCodexFailure, parseRetryAt } from "./errors";

const NOW = new Date(2026, 11, 13, 0, 30, 0); // 13 Dec 2026 00:30 local

describe("parseRetryAt", () => {
  it("parses a clock time later today", () => {
    const at = new Date(parseRetryAt("…or try again at 4:44 AM.", NOW)!);
    expect([at.getDate(), at.getHours(), at.getMinutes()]).toEqual([13, 4, 44]);
  });

  it("rolls a past clock time over to tomorrow and handles PM / 12 AM", () => {
    const pm = new Date(parseRetryAt("try again at 12:10 AM", NOW)!);
    expect([pm.getDate(), pm.getHours(), pm.getMinutes()]).toEqual([14, 0, 10]);
    const evening = new Date(parseRetryAt("try again at 7:05 PM", NOW)!);
    expect([evening.getDate(), evening.getHours()]).toEqual([13, 19]);
  });

  it("parses an explicit date and relative durations", () => {
    const dated = new Date(parseRetryAt("try again at Dec 14th, 2026 4:44 AM", NOW)!);
    expect([dated.getMonth(), dated.getDate(), dated.getHours()]).toEqual([11, 14, 4]);
    const rel = new Date(parseRetryAt("try again in 2 hours 5 minutes", NOW)!);
    expect(rel.getTime() - NOW.getTime()).toBe((2 * 60 + 5) * 60_000);
  });

  it("returns null when there is no time", () => {
    expect(parseRetryAt("try again later", NOW)).toBeNull();
  });
});

describe("classifyCodexFailure", () => {
  it.each([
    ["You’ve hit your usage limit. Upgrade to Pro … or try again at 4:44 AM.", "usage_limited"],
    ["unexpected status 401 Unauthorized: Missing bearer or basic authentication in header", "auth_required"],
    ["unexpected status 429 Too Many Requests", "rate_limited"],
    ["stream disconnected before completion", "network"],
    ["unexpected status 503 Service Unavailable", "network"],
    ["model produced something odd", "codex_failed"],
  ])("%s → %s", (message, code) => {
    expect(classifyCodexFailure(message, NOW).code).toBe(code);
  });

  it("only network-ish failures are transient", () => {
    expect(classifyCodexFailure("429 rate limit", NOW).transient).toBe(true);
    expect(classifyCodexFailure("stream disconnected", NOW).transient).toBe(true);
    expect(classifyCodexFailure("usage limit, try again at 4:44 AM", NOW).transient).toBe(false);
    expect(classifyCodexFailure("401 Unauthorized", NOW).transient).toBe(false);
  });
});
