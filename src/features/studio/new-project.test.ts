import { describe, expect, it } from "vitest";
import { createProjectInput } from "@/contracts/api";
import { newProjectBody } from "./new-project-body";

describe("newProjectBody (Studio → POST /api/projects)", () => {
  it("is accepted by the platform's schema and starts private, without a brief", () => {
    const parsed = createProjectInput.parse(newProjectBody("  Atlas capsule  ", " Margilan ikat, one line ", ["designer"]));
    expect(parsed).toMatchObject({ title: "Atlas capsule", description: "Margilan ikat, one line", myRoles: ["designer"], briefId: null, visibility: "private" });
  });

  it("allows an empty description and up to four roles", () => {
    expect(createProjectInput.safeParse(newProjectBody("A", "", ["designer", "stylist", "model", "3d_artist"])).success).toBe(true);
  });

  it("is refused without a title or a role, or with more than four roles", () => {
    expect(createProjectInput.safeParse(newProjectBody("   ", "", ["designer"])).success).toBe(false);
    expect(createProjectInput.safeParse(newProjectBody("A", "", [])).success).toBe(false);
    expect(createProjectInput.safeParse(newProjectBody("A", "", ["designer", "stylist", "model", "3d_artist", "photographer"])).success).toBe(false);
  });
});
