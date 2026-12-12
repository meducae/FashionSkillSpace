import { afterEach, describe, expect, it, vi } from "vitest";
import { aiConfig, taskSettings } from "./config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("aiConfig", () => {
  it("defaults to the bundled codex, concurrency 1, no test double", () => {
    vi.stubEnv("CODEX_BIN", "");
    vi.stubEnv("ATELIER_AI_TEST_DOUBLE", "");
    const cfg = aiConfig();
    expect(cfg.codexBin).toMatch(/codex$/);
    expect(cfg.model).toBe("gpt-6.2-astra");
    expect(cfg.concurrency).toBe(1);
    expect(cfg.testDouble).toBe(false);
  });

  it("enables the test double only with the flag AND the fixture path, and labels its model", () => {
    vi.stubEnv("ATELIER_AI_TEST_DOUBLE", "1");
    vi.stubEnv("CODEX_BIN", "/somewhere/else/codex");
    expect(aiConfig().testDouble).toBe(false);
    vi.stubEnv("CODEX_BIN", "/repo/src/server/ai/codex/__fixtures__/fake-codex.mjs");
    expect(aiConfig()).toMatchObject({ testDouble: true, model: "test-double" });
  });

  it("refuses the test double in production unless an explicit e2e flag is set", () => {
    vi.stubEnv("ATELIER_AI_TEST_DOUBLE", "1");
    vi.stubEnv("CODEX_BIN", "/repo/src/server/ai/codex/__fixtures__/fake-codex.mjs");
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(aiConfig()).toMatchObject({ testDouble: false, model: "gpt-6.2-astra" });
    vi.stubEnv("ATELIER_E2E", "1");
    expect(aiConfig().testDouble).toBe(true);
  });

  it("clamps concurrency to 1–2 and reads per-task overrides", () => {
    vi.stubEnv("ATELIER_AI_CONCURRENCY", "8");
    expect(aiConfig().concurrency).toBe(2);
    expect(taskSettings("change_note")).toEqual({ effort: "low", timeoutMs: 90_000 });
    vi.stubEnv("ATELIER_AI_EFFORT_CREATIVE_REVIEW", "high");
    vi.stubEnv("ATELIER_AI_TIMEOUT_CREATIVE_REVIEW", "120");
    expect(taskSettings("creative_review")).toEqual({ effort: "high", timeoutMs: 120_000 });
    vi.stubEnv("ATELIER_AI_EFFORT_CREATIVE_REVIEW", "ludicrous");
    expect(taskSettings("creative_review").effort).toBe("medium");
  });
});
