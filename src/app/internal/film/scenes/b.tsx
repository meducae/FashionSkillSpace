"use client";
/**
 * Scenes 4–5: the 3D garment on the drop → the real studio → real alternatives (five pieces made in the product,
 * each as its flat and its 3D) → AI: a garment proposed from one line, and the Creative Director's review of V1,
 * previewed in 3D and decided by the designer.
 */
import { BEAT, M } from "../lib/timeline";
import { clamp, ease, lerp, progress, spring } from "../lib/motion";
import { C, Cap, Caption, Img, Layer, PlateBlend, Pointer, SeqCap, Sweep, Vignette, Words, cap, font, mapPoint, plateFrame, seqFrame, type Rect } from "../lib/ui";
import { FlatLines, regionBox, type FlatPlacement } from "../lib/flat";
import type { SceneProps } from "./types";

const FULL: Rect = [0, 45, 1440, 810];
const STAGE: Rect = [0, 0, 1920, 1080];
const VIEWPORT: Rect = [292, 45, 806, 712];

/* ------------------------------------------------------------------ S4 · give it form → your digital atelier */

export function S4Atelier({ t }: SceneProps) {
  if (t < M.drop - 0.1 || t > M.alternatives + 0.4) return null;
  const pf = clamp(Math.round((t - M.drop) * 60), 0, 419);
  const flash = t < M.drop ? 0 : 1 - ease.out(progress(t, M.drop, M.drop + 0.35));
  const plateIn = ease.out(progress(t, M.drop - 0.04, M.drop + 0.08));
  // pull back: the 3D garment shrinks to where the studio shows it, the studio opens around it
  const pull = ease.inOut(progress(t, M.studio - 0.15, M.studio + 0.55));
  const studioOpen = ease.out(progress(t, M.studio + 0.05, M.studio + 0.75));
  const plateOut = ease.inOut(progress(t, M.studio + 0.35, M.studio + 0.7));
  const toCard = ease.inOut(progress(t, M.atelier - 0.35, M.atelier + 0.45));
  const cardRot = lerp(0, -11, toCard);
  // studio card: full frame → a floating card on the right
  const cardBox: Rect = [lerp(0, 640, toCard), lerp(0, 132, toCard), lerp(1920, 1240, toCard), lerp(1080, 698, toCard)];
  const orbitP = progress(t, M.studio + 0.8, M.partsClick - 0.35);
  // parts macro
  const parts = ease.inOut(progress(t, M.partsClick - 0.75, M.partsClick - 0.2));
  const floatP = ease.inOut(progress(t, M.partsClick + 0.85, M.partsClick + 1.4));
  const exit = ease.in(progress(t, M.alternatives - 0.05, M.alternatives + 0.3));
  const LEFT: Rect = [10, 48, 285, 262];
  const LEFT_BOX: Rect = [120, 170, 640, 588];
  const VP_BOX: Rect = [820, 96, 1000, 883];
  const row = mapPoint([150, 226], LEFT, LEFT_BOX);
  return (
    <Layer z={16} style={{ opacity: 1 - exit, transform: `translate3d(0, ${-exit * 80}px, 0)` }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 42% 58% at 50% 48%, rgb(52 60 70 / 0.95), #0b0c0e 80%)" }} />
      {/* "Give it form." stands behind the garment, on either side of it */}
      <Words text="Give it" t={t} start={M.drop + 0.12} end={M.studio - 0.6} x={668} y={400} size={196} align="right" width={900}
        style={{ ...font.display(900, 125), letterSpacing: "-0.03em" }} color="rgb(242 239 233 / 0.94)" stagger={0.1} dur={0.9} />
      <Words text="form." t={t} start={M.drop + 0.32} end={M.studio - 0.5} x={1252} y={400} size={196} width={900}
        style={{ ...font.display(900, 125), letterSpacing: "-0.03em" }} color="rgb(242 239 233 / 0.94)" stagger={0.1} dur={0.9} />
      {/* the reveal plate (real engine, saved V1) */}
      {plateOut < 1 && parts < 1 ? (
        <div style={{ position: "absolute", inset: 0, opacity: plateIn * (1 - plateOut),
          transform: `translate3d(${lerp(0, -49, pull)}px, ${lerp(0, -56, pull)}px, 0) scale(${lerp(1, 0.772, pull)})`, transformOrigin: "960px 540px" }}>
          <Img src={plateFrame("reveal", pf)} box={STAGE} />
        </div>
      ) : null}
      {flash > 0 ? <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", background: `radial-gradient(ellipse 40% 50% at 50% 50%, rgb(255 250 240 / ${0.22 * flash}), transparent 70%)` }} /> : null}
      {/* the real studio */}
      {studioOpen > 0 && parts < 1 ? (
        <div style={{ position: "absolute", inset: 0, perspective: 2200, opacity: 1 - parts }}>
          <div style={{ position: "absolute", inset: 0, transformOrigin: "1300px 470px", transform: `rotateY(${cardRot}deg)`,
            clipPath: `circle(${studioOpen * 1300}px at 911px 484px)` }}>
            {t < M.studio + 0.8 ? <Cap src={cap("e02-studio-v1")} crop={FULL} box={cardBox} radius={lerp(0, 18, toCard)} shadow={toCard > 0.05} />
              : <SeqCap src={(i) => seqFrame("e04-orbit", i)} total={120} p={orbitP} crop={FULL} box={cardBox} radius={lerp(0, 18, toCard)} shadow={toCard > 0.05} />}
          </div>
        </div>
      ) : null}
      <Words text="Your digital atelier." t={t} start={M.atelier} end={M.partsClick - 0.55} x={96} y={420} size={92} width={560}
        style={{ ...font.display(800, 112), letterSpacing: "-0.02em" }} color={C.paper} stagger={0.08} dur={0.6} lineHeight={1.0} />
      {/* parts list + the selected region on the garment */}
      {parts > 0 && floatP < 1 ? (
        <div style={{ position: "absolute", inset: 0, opacity: parts * (1 - floatP) }}>
          <Cap src={cap(t < M.partsClick ? "e03-parts" : "g01-trim-selected")} crop={LEFT} box={LEFT_BOX} radius={18} shadow />
          <Cap src={cap(t < M.partsClick ? "e03-parts" : "g01-trim-selected")} crop={VIEWPORT} box={VP_BOX} radius={18} shadow />
        </div>
      ) : null}
      {floatP > 0 ? <FloatingStudio t={t} p={floatP} /> : null}
      <Caption text="The real studio · every region named · the same garment" t={t} start={M.partsClick - 0.2} end={M.alternatives - 0.2} x={120} y={1010} color={C.ink2} />
      <Pointer t={t} visible={[M.partsClick - 0.7, M.partsClick + 0.8]} clicks={[M.partsClick]} keys={[
        { t: M.partsClick - 0.7, x: 900, y: 860 },
        { t: M.partsClick - 0.1, x: row[0], y: row[1] },
        { t: M.partsClick + 0.8, x: row[0] + 40, y: row[1] + 30 },
      ]} />
    </Layer>
  );
}

/** The studio's three areas pulled apart in depth (the same real capture, cut along its own panels). */
function FloatingStudio({ t, p }: { t: number; p: number }) {
  const drift = progress(t, M.partsClick + 0.85, M.alternatives);
  const rot = lerp(-26, -12, ease.out(drift));
  const src = cap("g01-trim-selected");
  const layer = (crop: Rect, box: Rect, z: number, delay: number) => {
    const s = ease.out(clamp((p - delay) / (1 - delay)));
    return (
      <div style={{ position: "absolute", inset: 0, transform: `translate3d(0, ${(1 - s) * 50}px, ${z * s}px)`, opacity: s }}>
        <Cap src={src} crop={crop} box={box} radius={18} shadow />
      </div>
    );
  };
  return (
    <div style={{ position: "absolute", inset: 0, perspective: 2000 }}>
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transformOrigin: "960px 540px", transform: `rotateY(${rot}deg) rotateX(4deg) translate3d(${lerp(60, -40, drift)}px, 0, 0)` }}>
        {layer([10, 45, 285, 720], [150, 150, 304, 768], 120, 0)}
        {layer(VIEWPORT, [500, 130, 852, 753], 0, 0.15)}
        {layer([1105, 45, 325, 720], [1395, 150, 347, 768], 200, 0.3)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ S4b · alternatives: five real pieces, flat + 3D */

const PIECES = [
  { key: "chapanV2", label: "Chapan · stand collar · atlas trim" },
  { key: "jacketV1", label: "Jacket · oversized · proposed by AI" },
  { key: "hoodieV1", label: "Hoodie · atlas sleeve stripes" },
  { key: "coatV1", label: "Coat · lapels · coating wool" },
  { key: "vestV1", label: "Nimcha · adras · atlas trim" },
];

export function S4bAlternatives({ t, data }: SceneProps) {
  if (t < M.alternatives - 0.2 || t > M.aiWords + 0.3) return null;
  const exit = ease.in(progress(t, M.aiWords - 0.35, M.aiWords + 0.05));
  const bgIn = ease.out(progress(t, M.alternatives - 0.2, M.alternatives + 0.25));
  const pp = progress(t, M.alternatives, M.aiWords + 0.3);
  const plateH = 740, plateW = (820 / 1080) * plateH, pxPerM = (1080 * 0.86 / 1.25) * (plateH / 1080);
  return (
    <Layer z={18} style={{ opacity: 1 - exit }}>
      <div style={{ position: "absolute", inset: 0, opacity: bgIn, background: "radial-gradient(ellipse 70% 60% at 50% 60%, rgb(42 48 56 / 0.9), #0b0c0e 85%)" }} />
      <Words text="One spec. Flat and 3D." t={t} start={M.alternatives + 0.05} end={M.aiWords - 0.4} x={96} y={64} size={66} width={1200}
        style={{ ...font.display(800, 112), letterSpacing: "-0.015em" }} color={C.paper} stagger={0.07} />
      <Caption text="Five pieces made in the builder · built by the parametric engine" t={t} start={M.alternatives + 0.5} end={M.aiWords - 0.3} x={98} y={150} />
      {PIECES.map((piece, i) => {
        const d = data.designs[piece.key];
        if (!d?.state.garment) return null;
        const at0 = M.alternatives - 0.05 + i * BEAT;
        const s = spring(t - at0, { stiffness: 150, damping: 20 });
        const out = ease.in(progress(t, M.aiWords - 0.4 + i * 0.04, M.aiWords + i * 0.04));
        const cx = 192 + i * 384;
        const top = 238;
        // the flat behind the 3D, at the same scale: its neck point at the 3D neck height (same base block)
        const body = regionBox(d.state.garment, "body")!;
        const neckY = top + plateH / 2 - (1.45 - 0.98) * pxPerM;
        const place: FlatPlacement = { s: pxPerM / 100 * 1.18, ox: cx, oy: neckY - body[1] * (pxPerM / 100) * 1.18 - 20 };
        return (
          <div key={piece.key} style={{ position: "absolute", inset: 0, opacity: clamp(s * 1.4) * (1 - out), transform: `translate3d(0, ${(1 - s) * 70 - out * 60}px, 0)` }}>
            <FlatLines spec={d.state.garment} place={place} p={progress(t, at0, at0 + 0.9)} color="rgb(233 228 218 / 0.34)" width={1.6} />
            <PlateBlend id={`turn-${piece.key}`} total={240} p={pp} box={[cx - plateW / 2, top, plateW, plateH]} />
            <div style={{ position: "absolute", left: cx - 180, top: top + plateH + 6, width: 360, textAlign: "center", ...font.mono(400), fontSize: 14,
              letterSpacing: "0.08em", textTransform: "uppercase", color: i === 1 ? C.ai : C.ink2 }}>{piece.label}</div>
          </div>
        );
      })}
      <Vignette strength={0.45} />
    </Layer>
  );
}

/* ------------------------------------------------------------------ S5 · intelligence in every detail */

const FIELD: Rect = [866, 170, 552, 64];
const FIELD_BOX: Rect = [384, 474, 1152, 133];
const PROPOSAL: Rect = [876, 278, 528, 597];
const PROPOSAL_BOX: Rect = [1010, 120, 739, 836];
const PREVIEW_3D: Rect = [0, 55, 840, 845];
const PREVIEW_3D_BOX: Rect = [90, 150, 830, 835];
const COMPOSER: Rect = [1110, 55, 330, 250];
const COMPOSER_BOX: Rect = [1110, 230, 700, 530];
const RESULT: Rect = [1110, 55, 330, 600];
const RESULT_BOX: Rect = [1150, 50, 528, 960];
const VP_LEFT: Rect = [70, 120, 980, 866];
/** The review paragraph, its model/time line and the product's honesty line, at a readable size (≤ 2.6× of 2× pixels). */
const READOUT: Rect = [1114, 430, 320, 200];
const READOUT_BOX: Rect = [544, 230, 832, 520];
const GRID: Rect = [1105, 45, 325, 840];
const GRID_BOX: Rect = [1440, 40, 387, 1000];
const VP_CHOICE: Rect = [110, 90, 1100, 972];

export function S5Intelligence({ t }: SceneProps) {
  if (t < M.aiWords - 0.3 || t > M.together + 0.3) return null;
  const sceneIn = ease.out(progress(t, M.aiWords - 0.25, M.aiWords + 0.15));
  const exit = ease.in(progress(t, M.together - 0.3, M.together + 0.1));
  // A · from one line to a garment (the AI proposal, real run)
  const partA = t < M.aiReview + 0.25;
  const typing = clamp(Math.round(progress(t, M.aiWords + 0.15, M.aiWords + 1.25) * 93), 0, 93);
  const fieldOut = ease.inOut(progress(t, M.aiProposal - 0.2, M.aiProposal + 0.15));
  const fieldSrc = t < M.aiProposalClick - 0.3 ? seqFrame("m01-proposal-typing", typing) : t < M.aiProposalClick ? cap("m02-proposal-submit-hover") : cap("m03-proposal-running");
  const propIn = ease.out(progress(t, M.aiProposal, M.aiProposal + 0.55));
  const aOut = ease.inOut(progress(t, M.aiReview - 0.25, M.aiReview + 0.2));
  const submit = mapPoint([1320, 200], FIELD, FIELD_BOX);
  // B · the Creative Director on V1
  const bIn = ease.out(progress(t, M.aiReview - 0.1, M.aiReview + 0.35));
  const resultIn = ease.out(progress(t, M.aiResult - 0.05, M.aiResult + 0.4));
  const previewIn = ease.inOut(progress(t, M.aiPreview - 0.15, M.aiPreview + 0.3));
  const bOut = ease.inOut(progress(t, M.ownChoice - 0.2, M.ownChoice + 0.2));
  const readout = Math.min(ease.out(progress(t, M.aiReadout, M.aiReadout + 0.3)), 1 - ease.inOut(progress(t, M.aiCompareClick - 0.55, M.aiCompareClick - 0.3)));
  const send = mapPoint([1326, 278], COMPOSER, COMPOSER_BOX);
  const compareBtn = mapPoint([1207, 275], RESULT, RESULT_BOX);
  const composerSrc = t < M.aiReviewClick - 0.25 ? cap("f01-ai-composer") : t < M.aiReviewClick + 0.1 ? cap("f02-ai-send-hover") : cap("f03-ai-running");
  // C · the designer decides
  const cIn = ease.out(progress(t, M.ownChoice - 0.05, M.ownChoice + 0.4));
  const tile = mapPoint([1363, 821], GRID, GRID_BOX);
  const hem = mapPoint([660, 655], VIEWPORT, VP_CHOICE);
  const fly = progress(t, M.atlasClick + 0.02, M.atlasClick + 0.45);
  const flyX = lerp(tile[0], hem[0], ease.inOut(fly)), flyY = lerp(tile[1], hem[1], ease.inOut(fly)) - Math.sin(Math.PI * fly) * 140;
  const push = progress(t, M.ownChoice, M.together);
  return (
    <Layer z={20} style={{ opacity: sceneIn * (1 - exit) }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 60% at 50% 50%, rgb(34 40 46 / 0.95), #0b0c0e 85%)" }} />
      <Words text="Intelligence in every detail." t={t} start={M.aiWords} end={M.aiReview - 0.35} x={92} y={30} size={66} width={1700}
        style={{ ...font.display(800, 112), letterSpacing: "-0.02em" }} color={C.paper} stagger={0.06} dur={0.6} />
      {partA ? (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - aOut }}>
          <div style={{ position: "absolute", inset: 0, opacity: 1 - fieldOut, transform: `scale(${lerp(1, 0.92, fieldOut)})`, transformOrigin: "960px 540px" }}>
            <Cap src={fieldSrc} crop={FIELD} box={FIELD_BOX} radius={22} shadow />
            <Caption text="Describe a garment in one line" t={t} start={M.aiWords + 0.3} end={M.aiProposal - 0.1} x={386} y={636} />
          </div>
          {propIn > 0 ? (
            <>
              <div style={{ position: "absolute", inset: 0, opacity: propIn, transform: `translate3d(${(1 - propIn) * -60}px,0,0)` }}>
                <Cap src={cap("m05-proposal-preview")} crop={PREVIEW_3D} box={PREVIEW_3D_BOX} radius={18} shadow />
              </div>
              <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 ${(1 - propIn) * 100}% 0)` }}>
                <Cap src={cap("m04-proposal-result")} crop={PROPOSAL} box={PROPOSAL_BOX} radius={18} shadow />
              </div>
              <Caption text="A real proposal · the engine's options and library fabrics · kept by the designer" t={t} start={M.aiProposal + 0.4} end={M.aiReview} x={92} y={1010} color={C.ai} />
            </>
          ) : null}
        </div>
      ) : null}
      {t > M.aiReview - 0.15 && t < M.ownChoice + 0.25 ? (
        <div style={{ position: "absolute", inset: 0, opacity: bIn * (1 - bOut) }}>
          <div style={{ position: "absolute", inset: 0, opacity: 1 - previewIn }}>
            <Cap src={cap(t < M.aiResult ? "f01-ai-composer" : "f04-ai-result")} crop={VIEWPORT} box={VP_LEFT} radius={18} shadow />
            {t < M.aiResult + 0.4 ? (
              <div style={{ position: "absolute", inset: 0, opacity: 1 - resultIn }}>
                <Cap src={composerSrc} crop={COMPOSER} box={COMPOSER_BOX} radius={18} shadow />
                <Caption text="The AI receives three rendered views of V1" t={t} start={M.aiReview + 0.3} end={M.aiResult} x={1112} y={786} color={C.ai} />
              </div>
            ) : null}
            {resultIn > 0 ? (
              <div style={{ position: "absolute", inset: 0, opacity: resultIn, transform: `translate3d(0, ${(1 - resultIn) * 30}px, 0)` }}>
                <Cap src={cap("f04-ai-result")} crop={RESULT} box={RESULT_BOX} radius={18} shadow>
                  <Sweep p={progress(t, M.aiResult + 0.5, M.aiResult + 1.9)} opacity={0.18} angle={180} width={0.12} blend="screen" />
                </Cap>
                <Caption text="A real review of V1 · in Uzbek · a recommendation" t={t} start={M.aiResult + 0.3} end={M.aiPreview} x={1150} y={1026} color={C.ai} />
              </div>
            ) : null}
          </div>
          {readout > 0 ? (
            /* one readable beat of what the AI produced: the review itself, in Uzbek, with its model/time line */
            <div style={{ position: "absolute", inset: 0, opacity: readout }}>
              <div style={{ position: "absolute", inset: 0, background: "rgb(8 9 11 / 0.82)", backdropFilter: "blur(6px)" }} />
              <div style={{ position: "absolute", inset: 0, transform: `scale(${lerp(0.96, 1, readout)})`, transformOrigin: "960px 520px" }}>
                <Cap src={cap("f04-ai-result")} crop={READOUT} box={READOUT_BOX} radius={20} shadow />
              </div>
              <Caption text="In English: the large adras motif suits the silhouette; for the front edge, try a trim closer to the pattern's colour"
                t={t} start={M.aiReadout + 0.25} end={M.aiCompareClick - 0.35} x={960} y={READOUT_BOX[1] + READOUT_BOX[3] + 30} align="center" color={C.ai} size={16} />
            </div>
          ) : null}
          {previewIn > 0 ? (
            <div style={{ position: "absolute", inset: 0, opacity: previewIn }}>
              <Cap src={cap("f05-ai-compare-3d")} crop={VIEWPORT} box={[352, 0, 1216, 1074]} radius={18} shadow />
              <Caption text="The proposal previewed in 3D · not applied" t={t} start={M.aiPreview + 0.2} end={M.ownChoice} x={960} y={1030} align="center" color={C.ai} />
            </div>
          ) : null}
        </div>
      ) : null}
      {cIn > 0 ? (
        <div style={{ position: "absolute", inset: 0, opacity: cIn }}>
          <div style={{ position: "absolute", inset: 0, transform: `scale(${lerp(1, 1.04, push)})`, transformOrigin: "660px 560px" }}>
            <Cap src={cap(t < M.atlasClick + 0.2 ? "g02-fabric-list" : "g03-trim-atlas")} crop={VIEWPORT} box={VP_CHOICE} radius={18} shadow />
          </div>
          <Cap src={cap(t < M.atlasClick ? "g02-fabric-list" : "g03-trim-atlas")} crop={GRID} box={GRID_BOX} radius={18} shadow />
          <Caption text="The designer decides · edge trim → Atlas · Pomegranate" t={t} start={M.ownChoice + 0.2} end={M.together} x={112} y={1012} color={C.ink2} />
          {fly > 0 && fly < 1 ? (
            <div style={{ position: "absolute", left: flyX - 36, top: flyY - 36, width: 72, height: 72, borderRadius: "50%", overflow: "hidden", boxShadow: "0 12px 30px rgb(0 0 0 / 0.5)",
              transform: `scale(${lerp(1, 0.55, fly)})`, opacity: 1 - ease.in(progress(fly, 0.8, 1)) }}>
              <img src="/library/materials/atlas-pomegranate/thumbnail.webp" alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
          ) : null}
        </div>
      ) : null}
      <Pointer t={t} visible={[M.aiWords + 1.2, M.aiReadout + 0.1]} clicks={[M.aiProposalClick, M.aiReviewClick]} keys={[
        { t: M.aiWords + 1.2, x: 1500, y: 860 },
        { t: M.aiProposalClick - 0.12, x: submit[0], y: submit[1] },
        { t: M.aiProposal + 0.3, x: submit[0] + 60, y: submit[1] + 200 },
        { t: M.aiReviewClick - 0.12, x: send[0], y: send[1] },
        { t: M.aiResult + 0.6, x: send[0] + 40, y: send[1] + 160 },
      ]} />
      <Pointer t={t} visible={[M.aiCompareClick - 0.45, M.atlasClick + 0.7]} clicks={[M.aiCompareClick, M.atlasClick]} keys={[
        { t: M.aiCompareClick - 0.45, x: compareBtn[0] + 60, y: compareBtn[1] + 140 },
        { t: M.aiCompareClick - 0.12, x: compareBtn[0], y: compareBtn[1] },
        { t: M.aiPreview + 0.3, x: compareBtn[0] + 40, y: compareBtn[1] + 120 },
        { t: M.atlasClick - 0.12, x: tile[0], y: tile[1] },
        { t: M.atlasClick + 0.7, x: tile[0] - 20, y: tile[1] - 40 },
      ]} />
    </Layer>
  );
}
