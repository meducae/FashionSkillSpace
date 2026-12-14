"use client";
/**
 * Garment design primitives (FDS, D-023): OptionTiles, MeasureSlider, ViewSwitch, on both surfaces.
 * The flats here are quick line drawings for the internal page only; the editor draws real ones (src/garment).
 */
import { useState, type ReactNode } from "react";
import { MeasureSlider, OptionTiles, ViewSwitch, type OptionTile } from "@/ui";
import { Pair, Row, Section } from "./kit";

/** The tee's front silhouette (a placeholder; the editor's flats come from src/garment's drawFlat). */
const BODY = "M22 12 L10 20 L6 34 L13 36 L15 30 L15 70 L45 70 L45 30 L47 36 L54 34 L50 20 L38 12";

/** Whole-garment flat for the canvas specimen: toile body, graphite line, non-scaling strokes. */
function Flat({ children }: { children?: ReactNode }) {
  return (
    <svg viewBox="-4 -6 68 80" aria-hidden className="fill-none">
      <path d={`${BODY} Z`} className="fill-flat-toile stroke-flat-line [stroke-width:var(--a-flat-w-outline)]" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {children}
    </svg>
  );
}

/**
 * A mini flat for an option tile (flats.md §6): the viewBox is the GROUP's frame (the union of all its options' region
 * boxes) + 35 % per side; the garment is ghost context (unfilled), the region is solid toile with a graphite outline.
 */
function MiniFlat({ region, bbox }: { region: string; bbox: [number, number, number, number] }) {
  const [x, y, w, h] = bbox;
  const viewBox = `${x - w * 0.35} ${y - h * 0.35} ${w * 1.7} ${h * 1.7}`;
  return (
    <svg viewBox={viewBox} aria-hidden className="fill-none" strokeLinejoin="round" strokeLinecap="round">
      <path d={BODY} className="stroke-flat-ghost [stroke-width:var(--a-flat-w-seam-mini)]" vectorEffect="non-scaling-stroke" />
      <path d={region} className="fill-flat-toile stroke-flat-line [stroke-width:var(--a-flat-w-outline-mini)]" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Garment-type tiles show the whole front silhouette in toile. */
function SilhouetteFlat({ d }: { d: string }) {
  return (
    <svg viewBox="-4 -6 68 82" aria-hidden className="fill-none" strokeLinejoin="round">
      <path d={d} className="fill-flat-toile stroke-flat-line [stroke-width:var(--a-flat-w-outline-mini)]" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Neckline regions with their boxes [x, y, w, h] on the tee. */
const NECK_REGIONS = [
  { id: "crew", label: "Crew", d: "M22 12 Q30 22 38 12 L35.5 12 Q30 18.5 24.5 12 Z", box: [22, 12, 16, 10] },
  { id: "v-neck", label: "V-neck", d: "M22 12 L30 29 L38 12 L35.5 12 L30 24 L24.5 12 Z", box: [22, 12, 16, 17] },
  { id: "stand", label: "Stand collar", d: "M22 12 L22 6 Q30 11 38 6 L38 12 Q30 17 22 12 Z", box: [22, 6, 16, 11] },
  {
    id: "shirt-collar",
    label: "Shirt collar",
    d: "M22 12 L26 22 L30 15 Z M38 12 L34 22 L30 15 Z M22 12 Q30 7 38 12 L30 15 Z",
    box: [22, 9.5, 16, 12.5],
  },
  { id: "lapel", label: "Notched lapel", d: "M22 12 L30 36 L25 27 L17 24 Z M38 12 L30 36 L35 27 L43 24 Z", box: [17, 12, 26, 24] },
  { id: "hood", label: "Hood", d: "M22 12 Q18 -2 30 -2 Q42 -2 38 12 Q30 17 22 12 Z", box: [18, -2, 24, 16] },
] as const;

/** flats.md §6: one crop per group: the union of the ENABLED options' region boxes, so all tiles share scale and framing. */
function unionBox(boxes: readonly (readonly [number, number, number, number])[]): [number, number, number, number] {
  const x0 = Math.min(...boxes.map((b) => b[0]));
  const y0 = Math.min(...boxes.map((b) => b[1]));
  const x1 = Math.max(...boxes.map((b) => b[0] + b[2]));
  const y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}
/** Unavailable for this garment (a shirt): framed like the rest but not counted in the frame, so it may clip. */
const NECK_DISABLED: Record<string, string> = { hood: "Shirts have collars, not hoods" };
const NECK_FRAME = unionBox(NECK_REGIONS.filter((r) => !(r.id in NECK_DISABLED)).map((r) => r.box));

const NECKLINES: OptionTile[] = NECK_REGIONS.map((r) => ({
  id: r.id,
  label: r.label,
  thumbnail: <MiniFlat region={r.d} bbox={NECK_FRAME} />,
  ...(r.id in NECK_DISABLED ? { isDisabled: true, disabledReason: NECK_DISABLED[r.id] } : {}),
}));

const GARMENT_TYPES: OptionTile[] = [
  { id: "tshirt", label: "T-shirt", thumbnail: <SilhouetteFlat d={`${BODY} Q30 21 22 12 Z`} /> },
  {
    id: "shirt",
    label: "Shirt",
    thumbnail: <SilhouetteFlat d="M22 12 L8 20 L2 66 L10 67 L15 32 L15 72 L45 72 L45 32 L50 67 L58 66 L52 20 L38 12 L34 20 L30 15 L26 20 Z" />,
  },
  {
    id: "hoodie",
    label: "Hoodie",
    thumbnail: <SilhouetteFlat d="M22 12 Q18 -2 30 -2 Q42 -2 38 12 L52 20 L58 66 L50 67 L45 34 L45 70 L15 70 L15 34 L10 67 L2 66 L8 20 Z" />,
  },
  {
    id: "vest",
    label: "Vest",
    thumbnail: <SilhouetteFlat d="M22 12 L16 16 Q18 26 15 32 L15 70 L45 70 L45 32 Q42 26 44 16 L38 12 L30 34 Z" />,
  },
];

const LENGTH_STOPS = [
  { value: 45, label: "Cropped" },
  { value: 68, label: "Hip" },
  { value: 80, label: "Thigh" },
  { value: 100, label: "Knee" },
];

/** Russian-length names on a narrow track: the names wrap into chips instead of colliding. */
const CROWDED_STOPS = [
  { value: 66, label: "До бедра" },
  { value: 70, label: "Удлинённая" },
  { value: 76, label: "Середина бедра" },
];

function GarmentSpecimens() {
  const [neckline, setNeckline] = useState("shirt-collar");
  const [type, setType] = useState("shirt");
  const [length, setLength] = useState(68);
  const [ended, setEnded] = useState<number | null>(null);
  const [view, setView] = useState("front");
  return (
    <>
      <Row label="garment type" className="flex-col items-stretch">
        <OptionTiles label="Garment" items={GARMENT_TYPES} selectedKey={type} onSelectionChange={setType} />
      </Row>
      <Row label="option tiles" className="flex-col items-stretch">
        <OptionTiles label="Neckline" items={NECKLINES} selectedKey={neckline} onSelectionChange={setNeckline} />
      </Row>
      <Row label="option tiles · sm" className="flex-col items-stretch">
        <OptionTiles label="Neckline (compact)" size="sm" items={NECKLINES} defaultSelectedKey="crew" />
      </Row>
      <Row label="measure slider" className="flex-col items-stretch gap-6">
        <div className="w-full max-w-[420px]">
          <MeasureSlider
            label="Body length"
            minValue={42}
            maxValue={110}
            step={0.5}
            value={length}
            onChange={setLength}
            onChangeEnd={setEnded}
            stops={LENGTH_STOPS}
            description={ended != null ? `Saved to history at ${ended} cm` : "From the shoulder's high point to the hem at centre back"}
          />
        </div>
        <div className="w-full max-w-[360px]">
          <MeasureSlider
            label="Flare"
            minValue={-8}
            maxValue={40}
            defaultValue={0}
            stops={[
              { value: -6, label: "Tapered" },
              { value: 0, label: "Straight" },
              { value: 12, label: "A-line" },
              { value: 28, label: "Full" },
            ]}
            description="Close stops stagger onto a second row, still under their ticks"
          />
        </div>
        <div className="w-full max-w-[260px]">
          <MeasureSlider label="Длина" minValue={60} maxValue={90} defaultValue={70} stops={CROWDED_STOPS} />
        </div>
        <div className="w-full max-w-[420px]">
          <MeasureSlider
            label="Sleeve length"
            minValue={0}
            maxValue={66}
            defaultValue={0}
            isDisabled
            disabledReason="A vest has no sleeves"
          />
        </div>
      </Row>
      <Row label="view switch" className="flex-col items-start gap-4">
        <div className="relative h-56 w-full max-w-[420px] overflow-hidden rounded-(--ui-r-media) bg-[radial-gradient(ellipse_70%_60%_at_50%_45%,var(--a-viewport-lift),var(--a-viewport))]">
          <div className="absolute inset-x-0 top-10 bottom-3 flex items-center justify-center [&>svg]:h-full">
            <Flat>
              <path
                d={view === "back" ? "M22 12 Q30 15 38 12" : "M22 12 L26 22 L30 16 L34 22 L38 12 M30 16 L30 70"}
                className="stroke-flat-line [stroke-width:var(--a-flat-w-seam)]"
                vectorEffect="non-scaling-stroke"
              />
            </Flat>
          </div>
          {/* flats.md §7: top centre of the stage, 16 px down, on glass */}
          <ViewSwitch
            aria-label="View"
            items={[
              { id: "front", label: "Front" },
              { id: "back", label: "Back" },
              { id: "3d", label: "3D", isDisabled: true },
            ]}
            selectedKey={view}
            onSelectionChange={setView}
            className="absolute top-4 left-1/2 -translate-x-1/2"
          />
        </div>
        <ViewSwitch
          aria-label="View (inline)"
          appearance="inline"
          items={[
            { id: "front", label: "Front" },
            { id: "back", label: "Back" },
            { id: "3d", label: "3D" },
          ]}
          selectedKey={view}
          onSelectionChange={setView}
        />
      </Row>
    </>
  );
}

export function GarmentSection() {
  return (
    <Section
      id="garment"
      title="Garment design"
      note="OptionTiles · MeasureSlider · ViewSwitch: the anatomy editor's controls (FDS). Flats here are placeholders."
    >
      <Pair>
        <GarmentSpecimens />
      </Pair>
    </Section>
  );
}
