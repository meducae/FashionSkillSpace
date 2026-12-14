import { describe, expect, it } from "vitest";
import type { ColourStory } from "@/contracts/ai";
import type { DesignState } from "@/contracts/design-state";
import { validateColourStory, type ColourStoryRefs } from "./colour-story";

const current: DesignState = {
  schema: "atelier/design-state@1",
  base: { assetId: "shirt-classic", blobHash: "0".repeat(64) },
  parts: { body: { material: "linen", color: "#c9bba4" }, buttons: { color: "#111214" } },
  accessories: [],
  presentation: { environment: "atelier", exposure: 1, background: "#d8d5cf", mannequin: false },
};

const refs: ColourStoryRefs = {
  partIds: new Set(["body", "collar", "buttons"]),
  fabrics: new Map([
    ["linen", { tintable: true }],
    ["wool-coating", { tintable: true }],
    ["floral-jacquard", { tintable: false }],
  ]),
  colours: new Map([
    ["sand", "#c9bba4"],
    ["teal", "#4f8f8b"],
    ["indigo", "#253455"],
    ["brief-1", "#A5533B"],
  ]),
  current,
};

const opt = (id: string, parts: ColourStory["options"][number]["parts"]) => ({ id, name: id, reason: "r", parts });

describe("validateColourStory", () => {
  it("keeps grounded options and lists every removed reference", () => {
    const { output, dropped } = validateColourStory(
      {
        options: [
          opt("o1", [
            { partId: "body", fabricId: "wool-coating", colourId: "brief-1" },
            { partId: "collar", fabricId: null, colourId: "teal" },
            { partId: "pocket", fabricId: null, colourId: "teal" },
            { partId: "collar", fabricId: null, colourId: "indigo" },
            { partId: "buttons", fabricId: "velvet-x", colourId: null },
            { partId: "buttons", fabricId: null, colourId: "#123456" },
          ]),
        ],
      },
      refs,
    );
    expect(output.options[0].parts).toEqual([
      { partId: "body", fabricId: "wool-coating", colourId: "brief-1" },
      { partId: "collar", fabricId: null, colourId: "teal" },
    ]);
    expect(dropped.map((d) => d.reason)).toEqual(["unknown_part:pocket", "duplicate:collar", "unknown_fabric:velvet-x", "unknown_colour:#123456"]);
  });

  it("removes a colour from a printed fabric and drops entries left empty", () => {
    const { output, dropped } = validateColourStory(
      {
        options: [
          opt("o1", [
            { partId: "body", fabricId: "floral-jacquard", colourId: "teal" },
            { partId: "collar", fabricId: null, colourId: null },
          ]),
        ],
      },
      refs,
    );
    expect(output.options[0].parts).toEqual([{ partId: "body", fabricId: "floral-jacquard", colourId: null }]);
    expect(dropped.map((d) => d.reason)).toEqual(["untintable_colour:body", "empty_op:collar"]);
  });

  it("drops options that change nothing or repeat an earlier option", () => {
    const { output, dropped } = validateColourStory(
      {
        options: [
          opt("same", [{ partId: "body", fabricId: "linen", colourId: "sand" }]),
          opt("a", [{ partId: "collar", fabricId: null, colourId: "teal" }]),
          opt("b", [
            { partId: "collar", fabricId: null, colourId: "teal" },
            { partId: "body", fabricId: "linen", colourId: null },
          ]),
        ],
      },
      refs,
    );
    expect(output.options.map((o) => o.id)).toEqual(["a"]);
    expect(dropped.map((d) => d.reason)).toEqual(["patch_noop:same", "duplicate:b"]);
  });
});
