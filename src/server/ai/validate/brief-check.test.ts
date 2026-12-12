import { describe, expect, it } from "vitest";
import type { BriefCheck } from "@/contracts/ai";
import { validateBriefCheck } from "./brief-check";

const refs = {
  items: new Map([
    ["r1", "requirement" as const],
    ["d1", "deliverable" as const],
    ["c-brand", "criterion" as const],
  ]),
  versionIds: new Set(["v7", "v9"]),
};

const item = (over: Partial<BriefCheck["items"][number]>): BriefCheck["items"][number] => ({
  id: "r1",
  kind: "requirement",
  text: "t",
  status: "met",
  rationale: "r",
  versionIds: ["v7"],
  ...over,
});

describe("validateBriefCheck", () => {
  it("keeps grounded items and corrects a mislabelled kind (the brief's id is authoritative)", () => {
    const { output, dropped } = validateBriefCheck(
      { summary: "s", missing: [], items: [item({}), item({ id: "d1", kind: "criterion", status: "partly", versionIds: ["v9", "v9"] }), item({ id: "c-brand", kind: "criterion", status: "not_evidenced", versionIds: [] })] },
      refs,
    );
    expect(output.items.map((i) => [i.id, i.kind, i.versionIds])).toEqual([
      ["r1", "requirement", ["v7"]],
      ["d1", "deliverable", ["v9"]],
      ["c-brand", "criterion", []],
    ]);
    expect(dropped).toEqual([{ path: "items[1].kind", reason: "kind_corrected:d1" }]);
  });

  it("drops unknown items, duplicates, foreign versions and uncited met/partly", () => {
    const { output, dropped } = validateBriefCheck(
      {
        summary: "s",
        missing: [],
        items: [
          item({ id: "x9" }),
          item({}),
          item({}),
          item({ id: "d1", kind: "deliverable", versionIds: ["v1-other-project"] }),
          item({ id: "c-brand", kind: "criterion", status: "partly", versionIds: [] }),
        ],
      },
      refs,
    );
    expect(output.items.map((i) => i.id)).toEqual(["r1"]);
    expect(dropped.map((d) => d.reason)).toEqual(["unknown_item:x9", "duplicate:r1", "foreign_version:v1-other-project", "uncited_status:c-brand"]);
  });
});
