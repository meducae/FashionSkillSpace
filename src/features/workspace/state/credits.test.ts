import { describe, expect, it } from "vitest";
import type { StateChange } from "@/contracts/design-state";
import { suggestCreditRole, versionRoles } from "./credits";

const fabric: StateChange = { scope: "part", partId: "p0", field: "material", from: null, to: "silk-satin" };
const colour: StateChange = { scope: "part", partId: "p0", field: "color", from: null, to: "#6b1e2e" };
const light: StateChange = { scope: "presentation", field: "environment", from: "atelier", to: "evening" };
const bag: StateChange = { scope: "accessory", accessoryId: "acc-1", field: "added", from: null, to: "bag" };

describe("credit role suggestion", () => {
  it("only roles that can save versions are candidates", () => {
    expect(versionRoles(["art_director", "model", "designer"])).toEqual(["designer"]);
    expect(suggestCreditRole(["model"], [colour])).toBeNull();
  });

  it("fabric work is credited to the textile role when the author has it", () => {
    expect(suggestCreditRole(["designer", "textile_specialist"], [fabric])).toBe("textile_specialist");
  });

  it("colour is design work; styling is the stylist's; light is the photographer's", () => {
    expect(suggestCreditRole(["textile_specialist", "designer"], [colour])).toBe("designer");
    expect(suggestCreditRole(["designer", "stylist"], [bag])).toBe("stylist");
    expect(suggestCreditRole(["designer", "photographer"], [light, light])).toBe("photographer");
  });

  it("the role covering most of the change set wins; ties keep member order", () => {
    expect(suggestCreditRole(["designer", "textile_specialist"], [colour, fabric])).toBe("designer");
    expect(suggestCreditRole(["designer"], [])).toBe("designer");
  });
});
