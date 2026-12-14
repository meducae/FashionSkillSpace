import { describe, expect, it } from "vitest";
import { garmentIssues, presetFor, regionsFor } from "@/contracts/garment";
import {
  applyChoice,
  applyMeasure,
  choiceProblem,
  emptyHistory,
  pushHistory,
  redoHistory,
  regionsOfZone,
  stopAt,
  undoHistory,
  withOption,
  zoneContent,
  zoneOf,
  zonesFor,
} from "./model";

describe("zones", () => {
  it("map every region of a spec to the section that edits it", () => {
    const shirt = presetFor("shirt");
    const regions = regionsFor(shirt);
    expect(regions.map(zoneOf)).not.toContain(undefined);
    expect(regionsOfZone("neckline", regions)).toEqual(["collar"]);
    expect(regionsOfZone("closure", regions)).toEqual(["placket", "hardware"]);
  });

  it("only offer sections with something to decide", () => {
    expect(zonesFor(presetFor("tshirt"))).not.toContain("closure"); // a T-shirt has one closure: none
    expect(zonesFor(presetFor("vest"))).not.toContain("sleeves"); // a vest is sleeveless by type
    expect(zonesFor(presetFor("coat"))).toEqual(["body", "neckline", "sleeves", "closure", "pockets", "hem", "panels"]);
  });
});

describe("zone content", () => {
  it("narrows measures to the type's range and keeps the stops inside it", () => {
    const coat = zoneContent("body", presetFor("coat"));
    const length = coat.measures.find((m) => m.path === "body.length")!;
    expect([length.min, length.max]).toEqual([85, 125]);
    expect(length.stops.map((s) => s.key)).toEqual(["knee", "midi"]);
  });

  it("keeps cuffs and the sleeve stripe once sleeves are gone, disabled with the reason; the width goes", () => {
    const sleeveless = applyMeasure(presetFor("shirt"), "sleeve.length", 0);
    expect(zoneContent("sleeves", sleeveless).measures.map((m) => m.path)).toEqual(["sleeve.length"]);
    expect(zoneContent("sleeves", sleeveless).choices.map((c) => c.path)).toEqual(["sleeve.cuff"]);
    expect(sleeveless.sleeve.cuff).toBe("none"); // the selection falls back to No cuff
    expect(choiceProblem(sleeveless, "sleeve.cuff", "band")).toBe("cuff_without_sleeve");
    expect(zoneContent("panels", sleeveless).panels).toContain("sleeveStripe");
    expect(choiceProblem(sleeveless, "panels.sleeveStripe", true)).toBe("stripe_without_sleeve");
  });

  it("reads a stop under the thumb", () => {
    const m = zoneContent("body", presetFor("tshirt")).measures.find((x) => x.path === "body.ease")!;
    expect(stopAt(m, 12)?.key).toBe("regular");
    expect(stopAt(m, 15)).toBeNull();
  });
});

describe("changes", () => {
  it("names why an option is unavailable instead of letting it break the garment", () => {
    const coat = presetFor("coat"); // lapel + buttons
    expect(choiceProblem(coat, "closure", "zip")).toBe("lapel_needs_open_front");
    expect(choiceProblem(coat, "closure", "wrap")).toBeNull();
    expect(choiceProblem(coat, "closure", coat.closure)).toBeNull(); // the current value is always available
  });

  it("resolves cross rules after a measure change, so the result always builds", () => {
    const shirt = presetFor("shirt"); // curved hem, band cuffs
    const short = applyMeasure(shirt, "body.length", 40); // below the type's range and too short for a curve
    expect(short.body.length).toBe(55); // clamped to the shirt's minimum
    const sleeveless = applyMeasure(shirt, "sleeve.length", 0);
    expect(sleeveless.sleeve.cuff).toBe("none");
    expect(garmentIssues(sleeveless)).toEqual([]);
  });

  it("previews an option on the current design for its thumbnail", () => {
    const hoodie = presetFor("hoodie");
    const zipped = withOption(hoodie, "closure", "zip");
    expect(zipped.closure).toBe("zip");
    expect(zipped.pockets.hip).toBe("kangaroo"); // a zip front keeps the kangaroo pocket
    expect(applyChoice(hoodie, "panels.yoke", true).panels.yoke).toBe(true);
  });
});

describe("history", () => {
  it("undoes and redoes committed changes in order", () => {
    const a = presetFor("jacket");
    const b = applyChoice(a, "neckline", "hood");
    const c = applyChoice(b, "closure", "buttons");
    let h = pushHistory(pushHistory(emptyHistory(), a), b);
    const u1 = undoHistory(h, c)!;
    expect(u1.spec).toBe(b);
    const u2 = undoHistory(u1.history, u1.spec)!;
    expect(u2.spec).toBe(a);
    expect(undoHistory(u2.history, u2.spec)).toBeNull();
    const r1 = redoHistory(u2.history, u2.spec)!;
    expect(r1.spec).toBe(b);
    h = pushHistory(r1.history, r1.spec); // a new change clears the redo stack
    expect(h.future).toEqual([]);
  });
});
