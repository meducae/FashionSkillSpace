import type { PublicPieceDTO } from "@/contracts/domain";
import { cx } from "@/features/shell/editorial";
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
