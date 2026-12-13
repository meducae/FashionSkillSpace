import type { PublicPieceDTO } from "@/contracts/domain";
import { getVersionDetail } from "@/features/shell/data";
import { DemoDataMark, MetaLine, cx } from "@/features/shell/editorial";
import { partColours } from "./colours";
import { PieceDetails } from "./piece-details";
import { PieceTile } from "./piece-tile";

/**
 * Pieces as a contact sheet. Identical presentation by default (FRZN): uniform 3:4 tiles, 2 columns on phones, 3 from
 * lg, 4 from xl — a flat colour strip has no detail to reward poster scale. The editorial rhythm (one lead, then pairs
 * and triplets) returns only when the lead piece has a real rendered preview to carry it.
 */
const RHYTHM = [
  "lg:col-span-6 lg:row-span-2",
  "lg:col-span-3",
  "lg:col-span-3",
  "lg:col-span-3",
  "lg:col-span-3",
  "lg:col-span-4",
  "lg:col-span-4",
  "lg:col-span-4",
] as const;

export async function PieceGrid({
  pieces,
  limit,
  layout = "gallery",
}: {
  pieces: PublicPieceDTO[];
  limit?: number;
  /** "row": a fixed 2/3-column row for narrow columns (the landing); "gallery": the full-width contact sheet. */
  layout?: "gallery" | "row";
}) {
  const list = limit ? pieces.slice(0, limit) : pieces;
  // Until a piece has a rendered preview, its tile shows the colours its designer set (real data, never a stock photo).
  const colours = new Map(
    await Promise.all(
      list.map(async (p) => {
        if (p.version.previews.length > 0)
          return [p.version.id, [] as string[]] as const;
        const detail = await getVersionDetail(p.version.id);
        return [
          p.version.id,
          detail.ok && detail.data ? partColours(detail.data.state) : [],
        ] as const;
      }),
    ),
  );
  // One piece reads as a feature (image + its credits), not a third-width card beside empty space.
  if (list.length === 1) {
    const only = list[0]!;
    // Nothing to look at yet (no preview, no colours set): lead with the design note and credits, not an empty frame.
    if (
      only.version.previews.length === 0 &&
      (colours.get(only.version.id) ?? []).length === 0
    ) {
      return (
        <div className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MetaLine
              className="mb-4"
              items={[
                only.design.category,
                only.isSeed ? <DemoDataMark key="demo" /> : null,
              ]}
            />
            <p className="mb-6 font-display text-display-md font-bold">
              {only.design.title}
            </p>
            <PieceDetails piece={only} />
          </div>
        </div>
      );
    }
    const rendered = only.version.previews.length > 0;
    return (
      <div className="grid grid-cols-2 gap-x-[var(--a-grid-gap)] gap-y-8 lg:grid-cols-12">
        <div
          className={
            rendered ? "col-span-2 lg:col-span-5" : "col-span-1 lg:col-span-3"
          }
        >
          <PieceTile
            piece={only}
            size={rendered ? "lg" : "md"}
            colours={colours.get(only.version.id)}
          />
        </div>
        <div
          className={
            rendered
              ? "col-span-2 lg:col-span-6 lg:col-start-7"
              : "col-span-2 lg:col-span-7 lg:col-start-5"
          }
        >
          <PieceDetails piece={only} />
        </div>
      </div>
    );
  }
  // The lead-image rhythm only reads with a real image to lead and enough work around it.
  const editorial =
    layout === "gallery" &&
    list.length >= 4 &&
    list[0]!.version.previews.length > 0;
  if (editorial) {
    return (
      <ul className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-12">
        {list.map((piece, i) => {
          const lead = i % RHYTHM.length === 0;
          return (
            <li
              key={piece.version.id}
              className={cx(
                "col-span-1",
                RHYTHM[i % RHYTHM.length],
                lead && "col-span-2",
              )}
            >
              <PieceTile
                piece={piece}
                size={lead ? "lg" : "md"}
                colours={colours.get(piece.version.id)}
              />
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <ul
      className={cx(
        "grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6",
        layout === "row" ? "md:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-4",
      )}
    >
      {list.map((piece) => (
        <li key={piece.version.id} className="min-w-0">
          <PieceTile piece={piece} colours={colours.get(piece.version.id)} />
        </li>
      ))}
    </ul>
  );
}
