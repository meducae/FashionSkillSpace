import { describe, expect, it } from "vitest";
import { layoutStops } from "./measure-math";

describe("layoutStops", () => {
  it("keeps well-spaced names on one row, centred under their ticks", () => {
    const l = layoutStops([60, 180, 300], [40, 40, 40], 360);
    expect(l).toEqual({ lefts: [40, 160, 280], rows: [0, 0, 0], rowCount: 1 });
  });

  it("clamps names at the track's ends", () => {
    const l = layoutStops([5, 355], [60, 60], 360);
    expect(l?.lefts).toEqual([0, 300]);
  });

  it("staggers a name that would touch its neighbour onto row 1 (flare: -6, 0, 12, 28 on -8…40 at 360 px)", () => {
    const track = 360;
    const at = (v: number) => ((v + 8) / 48) * track;
    const l = layoutStops([at(-6), at(0), at(12), at(28)], [62, 64, 56, 44], track);
    expect(l?.rows).toEqual([0, 1, 0, 0]);
    expect(l?.rowCount).toBe(2);
  });

  it("gives up (chips) when even two rows are not enough", () => {
    expect(layoutStops([50, 55, 60], [80, 80, 80], 300)).toBeNull();
  });

  it("can be limited to a single row", () => {
    expect(layoutStops([20, 40], [40, 40], 300, 4, 1)).toBeNull();
  });
});
