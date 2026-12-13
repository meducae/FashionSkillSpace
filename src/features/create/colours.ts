/**
 * The builder's own colour set (D-022): the swatches offered in the garment builder and the only colours, besides a
 * brief's palette, that the AI colour story may propose (the server validates against this list). Names come from
 * messages: create.colours.<key>.
 */
export const BUILDER_COLOURS = [
  ["chalk", "#ece6da"],
  ["sand", "#c9bba4"],
  ["ochre", "#c08a2e"],
  ["terracotta", "#a5533b"],
  ["burgundy", "#6e1f2b"],
  ["olive", "#5b6b3a"],
  ["teal", "#4f8f8b"],
  ["indigo", "#253455"],
  ["charcoal", "#2b2d31"],
  ["black", "#111214"],
] as const;

export type BuilderColourKey = (typeof BUILDER_COLOURS)[number][0];
