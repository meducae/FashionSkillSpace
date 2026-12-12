import type { PublicPieceDTO } from "@/contracts/domain";
import { VIEWER_READY } from "@/features/shell/engine";
import { cx, DemoDataMark } from "@/features/shell/editorial";
import { PieceDetails } from "./piece-details";
import { PieceTile } from "./piece-tile";

/**
 * A contact sheet with an editorial rhythm — one lead image, then pairs and triplets — instead of a uniform card
 * grid. Spans are on a 12-column grid at desktop; two columns on tablets; one on phones.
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

export function PieceGrid({ pieces, limit }: { pieces: PublicPieceDTO[]; limit?: number }) {
  const list = limit ? pieces.slice(0, limit) : pieces;
  // One piece reads as a feature (image + its credits), not a third-width card beside empty space.
  if (list.length === 1) {
    const only = list[0]!;
    // Without a rendered preview or the 3D viewer there is nothing to look at yet: show the credits, not an empty frame.
    if (!VIEWER_READY && only.version.previews.length === 0) {
      return (
        <div className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="mb-4 flex flex-wrap items-center gap-2 font-mono text-label text-ink-2 uppercase">
              <span>V{only.version.number}</span>
              <span>{only.design.category}</span>
              {only.isSeed ? <DemoDataMark /> : null}
            </p>
            <p className="mb-6 font-display text-display-md">{only.design.title}</p>
            <PieceDetails piece={only} />
          </div>
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <PieceTile piece={list[0]!} size="lg" />
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <PieceDetails piece={list[0]!} />
        </div>
      </div>
    );
  }
  // The lead-image rhythm only reads as editorial with enough work around it; a short list sits as an even row.
  const editorial = list.length >= 4;
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-12">
      {list.map((piece, i) => {
        const lead = editorial && i % RHYTHM.length === 0;
        const span = editorial ? RHYTHM[i % RHYTHM.length] : "lg:col-span-4";
        return (
          <li key={piece.version.id} className={cx(span, lead && "sm:col-span-2")}>
            <PieceTile piece={piece} size={lead ? "lg" : "md"} />
          </li>
        );
      })}
    </ul>
  );
}
