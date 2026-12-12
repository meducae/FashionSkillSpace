import { describe, expect, it } from "vitest";
import { safeExternalUrl, safeNextPath } from "./routes";

describe("safeNextPath (post-auth redirect)", () => {
  it("keeps same-origin relative paths with query and hash", () => {
    expect(safeNextPath("/briefs/b1/start?x=1#submit")).toBe("/briefs/b1/start?x=1#submit");
    expect(safeNextPath("/studio")).toBe("/studio");
  });

  it("rejects anything that could leave the origin", () => {
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "evil", "", "/\u0000x"]) {
      expect(safeNextPath(bad)).toBe("/studio");
    }
    expect(safeNextPath(undefined)).toBe("/studio");
    expect(safeNextPath(["/studio"])).toBe("/studio");
    expect(safeNextPath("/" + "a".repeat(600))).toBe("/studio");
  });
});

describe("safeExternalUrl (user and brand links)", () => {
  it("allows only http(s)", () => {
    expect(safeExternalUrl("https://tola.example/about")).toBe("https://tola.example/about");
    expect(safeExternalUrl("http://example.com")).toBe("http://example.com/");
    for (const bad of ["javascript:alert(1)", "JAVASCRIPT:alert(1)", "data:text/html,<b>x</b>", "vbscript:x", "not a url", null, ""]) {
      expect(safeExternalUrl(bad)).toBeNull();
    }
  });
});
