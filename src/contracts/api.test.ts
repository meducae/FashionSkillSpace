import { describe, expect, it } from "vitest";
import { nextPathSchema, safeNextPath, sameOriginPath } from "./api";

describe("?next= redirect paths", () => {
  it.each([
    "/.//evil.com",
    "//evil.com",
    "/\\evil.com",
    "/%2F%2Fevil.com",
    "/%2f%2fevil.com",
    "/%5Cevil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "/a/..//evil.com",
    "/%2e//evil.com",
    "/ok\u0000/path",
    "/ok\n/path",
    "",
    "studio",
  ])("rejects %j", (value) => {
    expect(sameOriginPath(value)).toBeNull();
    expect(safeNextPath(value)).toBe("/studio");
    expect(nextPathSchema.safeParse(value).success).toBe(false);
  });

  it("keeps same-origin paths (normalised)", () => {
    expect(safeNextPath("/ok/path?x=1#h")).toBe("/ok/path?x=1#h");
    expect(safeNextPath("/projects/p-1/./atelier/d-1")).toBe("/projects/p-1/atelier/d-1");
    expect(nextPathSchema.parse("/briefs/b-1")).toBe("/briefs/b-1");
    expect(safeNextPath(undefined, "/discover")).toBe("/discover");
  });
});

describe("myProjectsQuery", () => {
  it("splits a comma list of capabilities and rejects unknown ones", async () => {
    const { myProjectsQuery } = await import("./api");
    expect(myProjectsQuery.parse({ can: "design.create, design.edit" })).toEqual({ can: ["design.create", "design.edit"] });
    expect(myProjectsQuery.parse({})).toEqual({});
    expect(myProjectsQuery.safeParse({ can: "design.create,root" }).success).toBe(false);
    expect(myProjectsQuery.safeParse({ can: "design.create", other: "1" }).success).toBe(false);
  });
});
