"use client";
/**
 * The demonstration garment of the final presentation: the URBAN HERITAGE chapan the live demo creates (notes.s4).
 * The cover and slide 3 draw it with the real engine and the real flat, built in the browser from the same
 * GarmentSpec and fabrics by src/garment (exactly as /create previews), so nothing on these slides is a picture.
 */
import { useEffect, useMemo, useState } from "react";
import { normalizeGarmentSpec, presetFor, type GarmentRegion, type GarmentSpec } from "@/contracts/garment";
import { previewState, sha256Hex, type DesignDraft } from "@/features/create/design/logic";
import type { RegionLook } from "@/features/garment-editor/FlatSvg";
import { ViewerStage } from "@/features/shell/viewer-stage";
import { buildGarmentGlb, drawFlat } from "@/garment";

const preset = presetFor("chapan");

/** Chapan · knee length · stand collar · wrap · side vents (the preset otherwise), as created live. */
export const DEMO_SPEC: GarmentSpec = normalizeGarmentSpec({ ...preset, neckline: "stand", body: { ...preset.body, length: 100 } });

export const DEMO_FABRIC = "adras-madder-saffron";
export const DEMO_TRIM = "#4f8f8b";

export const DEMO_DRAFT: DesignDraft = {
  spec: DEMO_SPEC,
  look: { body: { material: DEMO_FABRIC }, sleeves: { material: DEMO_FABRIC }, trim: { color: DEMO_TRIM } },
  accessories: [],
};

/** The flat wears the same cloth: the adras albedo at its real 40 cm repeat, the trim in its colour. */
export const DEMO_FLAT_LOOK: Partial<Record<GarmentRegion, RegionLook>> = {
  body: { color: null, pattern: { href: `/library/materials/${DEMO_FABRIC}/baseColor.webp`, sizeCm: 40 } },
  sleeves: { color: null, pattern: { href: `/library/materials/${DEMO_FABRIC}/baseColor.webp`, sizeCm: 40 } },
  trim: { color: DEMO_TRIM },
};

export const demoFlat = (view: "front" | "back") => drawFlat(DEMO_SPEC, view);

// One object URL per generated GLB for the life of the page; a stable resolver (the engine keys loads by it).
const urls = new Map<string, string>();
const resolve = (hash: string) => urls.get(hash) ?? `/api/blobs/${hash}`;

function useDemoState() {
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const bytes = buildGarmentGlb(DEMO_SPEC);
      const h = await sha256Hex(bytes);
      if (!urls.has(h)) urls.set(h, URL.createObjectURL(new Blob([bytes as BlobPart], { type: "model/gltf-binary" })));
      if (alive) setHash(h);
    })();
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(() => (hash ? previewState(DEMO_DRAFT, { blobHash: hash }) : null), [hash]);
}

/** The chapan, display only, held at three-quarter; never focusable. */
export function DemoGarmentStage({ className, background = "#0b0c0e" }: { className?: string; background?: string }) {
  const state = useDemoState();
  return (
    <div className={className} inert>
      {/* Held at three-quarter (identity): a full turn shows the narrow side half the time and leaves the flat. */}
      {state ? <ViewerStage state={state} interactive={false} autoRotate={false} background={background} initialView="three_quarter" resolveBlobUrl={resolve} /> : null}
    </div>
  );
}
