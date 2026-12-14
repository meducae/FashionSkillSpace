import { describe, expect, it } from "vitest";
import { indexFromHash, isSafeHref, keyAction, parseMessage, SLIDE_TARGETS } from "./channel";

describe("presentation channel", () => {
  it("keeps the script inside the five-minute slot with a buffer", () => {
    const total = SLIDE_TARGETS.reduce((a, b) => a + b, 0);
    expect(total).toBeLessThanOrEqual(285);
    // The live demo (slides 4–6) gets about 115 s, as the founder's brief asks.
    expect(SLIDE_TARGETS[3] + SLIDE_TARGETS[4] + SLIDE_TARGETS[5]).toBe(115);
    expect(SLIDE_TARGETS).toHaveLength(8);
  });

  it("parses only well-formed messages", () => {
    expect(parseMessage({ type: "goto", index: 4 })).toEqual({ type: "goto", index: 4 });
    expect(parseMessage({ type: "goto", index: 9 })).toBeNull();
    expect(parseMessage({ type: "goto", index: 1.5 })).toBeNull();
    expect(parseMessage({ type: "next" })).toEqual({ type: "next" });
    expect(parseMessage({ type: "eval", code: "x" })).toBeNull();
    expect(parseMessage(null)).toBeNull();
  });

  it("allows navigation only to the presentation and demo steps", () => {
    expect(isSafeHref("/demo/step/signoff")).toBe(true);
    expect(isSafeHref("/presentation#5")).toBe(true);
    expect(isSafeHref("https://example.com")).toBe(false);
    expect(isSafeHref("//example.com")).toBe(false);
    expect(isSafeHref("/demo/step/../../api")).toBe(false);
    expect(parseMessage({ type: "navigate", href: "javascript:alert(1)" })).toBeNull();
  });

  it("maps clicker and keyboard keys", () => {
    expect(keyAction("PageDown")).toBe("next");
    expect(keyAction(" ")).toBe("next");
    expect(keyAction("PageUp")).toBe("prev");
    expect(keyAction("f")).toBe("fullscreen");
    expect(keyAction("Enter")).toBeNull();
  });

  it("reads the slide from the hash", () => {
    expect(indexFromHash("#5")).toBe(4);
    expect(indexFromHash("#0")).toBe(0);
    expect(indexFromHash("#99")).toBe(0);
    expect(indexFromHash("")).toBe(0);
  });
});
