import type { DesignState } from "@/contracts/design-state";
import type { Fabric } from "../lib/flat";

export interface PlateMeta {
  id: string;
  w: number;
  h: number;
  frames: number;
  registration: null | { bodyScreenCss: { left: number; top: number; right: number; bottom: number } };
}

/** Everything the composition loads once: real design states, the fabric library, the reveal's registration. */
export interface FilmData {
  designs: Record<string, { state: DesignState; title: string; versionId: string }>;
  fabrics: Fabric[];
  reveal: PlateMeta & { registration: NonNullable<PlateMeta["registration"]> };
}

export interface SceneProps {
  /** Film time in seconds (frame / FPS). */
  t: number;
  frame: number;
  data: FilmData;
}
