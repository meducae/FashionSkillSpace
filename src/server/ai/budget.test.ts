import { afterEach, describe, expect, it } from "vitest";
import { chargeAiRun } from "./budget";
import { AiError } from "./errors";

describe("public AI budget", () => {
  afterEach(() => {
    delete process.env.ATELIER_AI_RUNS_PER_HOUR;
    delete process.env.ATELIER_AI_RUNS_PER_CLIENT_HOUR;
  });

  it("does nothing when no cap is configured (the stage instance)", () => {
    for (let i = 0; i < 50; i++) chargeAiRun("client-free", 1_000_000);
  });

  it("caps runs per client and reports when the budget frees up", () => {
    process.env.ATELIER_AI_RUNS_PER_CLIENT_HOUR = "2";
    const t = 2_000_000_000;
    chargeAiRun("client-a", t);
    chargeAiRun("client-a", t + 1000);
    let caught: unknown;
    try {
      chargeAiRun("client-a", t + 2000);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AiError);
    expect((caught as AiError).code).toBe("usage_limited");
    expect(Date.parse((caught as AiError).retryAt!)).toBeGreaterThan(t + 2000);
    chargeAiRun("client-b", t + 2000); // another visitor is unaffected
  });

  it("caps all visitors together", () => {
    process.env.ATELIER_AI_RUNS_PER_HOUR = "1";
    const t = 3_000_000_000;
    chargeAiRun("client-c", t);
    expect(() => chargeAiRun("client-d", t + 1)).toThrow(AiError);
  });
});
