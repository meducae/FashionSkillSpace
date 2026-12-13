import { describe, expect, it } from "vitest";
import { createItems, navItems, placeOf } from "./nav-model";
import { routes } from "./routes";

const maker = { handle: "nilufar", isBrandRep: false };
const house = { handle: "freja", isBrandRep: true };
const keys = (items: { key: string }[]) => items.map((i) => i.key);
const current = (items: { key: string; current: boolean }[]) => items.filter((i) => i.current).map((i) => i.key);

describe("navItems", () => {
  it("gives signed-out visitors Discover only", () => {
    expect(keys(navItems(null, "/"))).toEqual(["discover"]);
  });

  it("gives makers Discover, Projects and Profile, and houses Briefs and Talent instead of Projects", () => {
    expect(keys(navItems(maker, "/"))).toEqual(["discover", "projects", "profile"]);
    expect(keys(navItems(house, "/"))).toEqual(["discover", "briefs", "talent", "profile"]);
    expect(navItems(maker, "/").find((i) => i.key === "profile")?.href).toBe(routes.folio("nilufar"));
  });

  it("lights exactly one place", () => {
    expect(current(navItems(maker, "/studio"))).toEqual(["projects"]);
    expect(current(navItems(maker, "/projects/p1/reviews/r1"))).toEqual(["projects"]);
    expect(current(navItems(house, "/studio"))).toEqual(["briefs"]);
    expect(current(navItems(house, "/studio/briefs/new"))).toEqual(["briefs"]);
    expect(current(navItems(house, "/studio/talent"))).toEqual(["talent"]);
    expect(current(navItems(maker, "/briefs/b1/start"))).toEqual(["discover"]);
    expect(current(navItems(null, "/houses/tola"))).toEqual(["discover"]);
    expect(current(navItems(maker, "/"))).toEqual([]);
    expect(current(navItems(maker, "/credits"))).toEqual([]);
  });

  it("treats your own portfolio as Profile and anyone else's as Discover", () => {
    expect(placeOf(maker, "/u/nilufar")).toBe("profile");
    expect(placeOf(maker, "/u/NILUFAR")).toBe("profile");
    expect(placeOf(maker, "/u/akmal")).toBe("discover");
    expect(placeOf(null, "/u/nilufar")).toBe("discover");
    expect(placeOf(maker, "/u/%E0%A4%A")).toBe("discover");
  });

  it("does not light Projects for a maker on a house-only page", () => {
    expect(placeOf(maker, "/studio/talent")).toBeNull();
  });
});

describe("createItems", () => {
  it("offers the builder to everyone, a project to makers and a brief to houses", () => {
    expect(createItems(null).map((i) => i.id)).toEqual(["garment"]);
    expect(createItems(maker).map((i) => i.id)).toEqual(["garment", "project"]);
    expect(createItems(house).map((i) => i.id)).toEqual(["garment", "brief"]);
  });

  it("navigates for garment and brief, and leaves project to the dialog", () => {
    const items = createItems(house);
    expect(items.find((i) => i.id === "garment")?.href).toBe(routes.create);
    expect(items.find((i) => i.id === "brief")?.href).toBe(routes.studioNewBrief);
    expect(createItems(maker).find((i) => i.id === "project")?.href).toBeUndefined();
  });
});

describe("routes.createFrom", () => {
  it("carries only the given starting points", () => {
    expect(routes.createFrom({})).toBe("/create");
    expect(routes.createFrom({ brief: "b-tashkent-modernism" })).toBe("/create?brief=b-tashkent-modernism");
    expect(routes.createFrom({ project: "p 1", garment: "shirt-classic" })).toBe("/create?project=p+1&garment=shirt-classic");
    expect(routes.createFrom({ garment: "shirt-classic", fabric: "velvet", colour: "7a1f2b" })).toBe(
      "/create?garment=shirt-classic&fabric=velvet&colour=7a1f2b",
    );
  });
});
