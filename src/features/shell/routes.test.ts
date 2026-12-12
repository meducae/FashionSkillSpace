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

  it("re-checks the path after dot-segment normalisation (no protocol-relative result)", () => {
    for (const bad of ["/.//evil.com", "/a/..//evil.com", "/%2e//evil.com", "/%2E%2E//evil.com", "/././/evil.com/x?y#z"]) {
      expect(safeNextPath(bad)).toBe("/studio");
    }
    expect(safeNextPath("/briefs/./b1/../b2")).toBe("/briefs/b2");
  });

  it("never sends a signed-in person back to the auth pages (no redirect loop)", () => {
    for (const loop of ["/signin", "/signin?next=/signin", "/signup", "/signup/", "/signin#x"]) {
      expect(safeNextPath(loop)).toBe("/studio");
    }
    expect(safeNextPath("/signing-guide")).toBe("/signing-guide");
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
