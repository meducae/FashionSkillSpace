"use client";
/**
 * Scenes 6–8: design together (V2, compare, review request, the art director's approval) → turn creativity into
 * experience (recorded evidence, the portfolio, the phone) → the collection and the brand.
 */
import { Wordmark } from "@/icons/wordmark";
import { BEAT, DURATION, M, at } from "../lib/timeline";
import { clamp, ease, lerp, progress, spring } from "../lib/motion";
import { C, Cap, Caption, Img, Layer, Phone, PlateBlend, Pointer, SeqCap, Sweep, Vignette, Words, cap, font, mapPoint, plateFrame, rectAt, seqFrame, PHONE, type Rect } from "../lib/ui";
import type { SceneProps } from "./types";

const FULL: Rect = [0, 45, 1440, 810];
const STAGE: Rect = [0, 0, 1920, 1080];

/* ------------------------------------------------------------------ S6 · design together (the break) */

const SAVE: Rect = [320, 108, 800, 586];
const SAVE_BOX: Rect = [720, 150, 1080, 791];
const TL: Rect = [292, 40, 806, 850];
const TL_BOX: Rect = [486, 40, 948, 1000];
const REQ: Rect = [439, 108, 560, 465];
const REQ_BOX: Rect = [560, 150, 800, 664];
const CMP_L: Rect = [40, 110, 950, 640];
const CMP_L_BOX: Rect = [70, 150, 1040, 701];
const DEC: Rect = [1020, 110, 400, 360];
const DEC_BOX: Rect = [1170, 150, 680, 612];
const COMPARE_PUSH: Rect = [292, 40, 1140, 641];

export function S6Together({ t }: SceneProps) {
  if (t < M.together - 0.3 || t > M.approved + 0.3) return null;
  const inP = ease.out(progress(t, M.together - 0.2, M.together + 0.3));
  const saveOut = ease.inOut(progress(t, M.timeline - 0.25, M.timeline + 0.1));
  const tlIn = ease.out(progress(t, M.timeline - 0.1, M.timeline + 0.35));
  const tlOut = ease.inOut(progress(t, M.compare - 0.2, M.compare + 0.15));
  const cmpIn = ease.out(progress(t, M.compare - 0.1, M.compare + 0.3));
  const cmpOut = ease.inOut(progress(t, M.request - 0.25, M.request + 0.1));
  const reqIn = ease.out(progress(t, M.request - 0.05, M.request + 0.35));
  const reqOut = ease.inOut(progress(t, M.review - 0.2, M.review + 0.15));
  const revIn = ease.out(progress(t, M.review - 0.05, M.review + 0.45));
  const exit = ease.in(progress(t, M.approved - 0.2, M.approved + 0.15));
  // the compare split, dragged from V1 to V2 with the product's own slider (146 real pointer steps of 3 px)
  const sweepF = clamp(Math.round(progress(t, M.compare + 0.55, M.request - 0.55) * 145), 0, 145);
  const cmpCrop = rectAt(t, [M.compare, M.compare + 1.2], [FULL, COMPARE_PUSH], ease.inOut);
  const saveBtn = mapPoint([1044, 662], SAVE, SAVE_BOX);
  const reqBtn = mapPoint([898, 539], REQ, REQ_BOX);
  const approve = mapPoint([1210, 381], DEC, DEC_BOX);
  // the saved version's garment flies into its card on the timeline
  const v2Card = mapPoint([533, 836], TL, TL_BOX);
  const flyP = ease.inOut(progress(t, M.saveClick + 0.1, M.timeline + 0.35));
  const flyH = lerp(620, 128, flyP);
  const typed = ease.inOut(progress(t, M.review + 0.7, M.review + 2.1));
  return (
    <Layer z={22} style={{ opacity: inP * (1 - exit) }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 60% at 55% 50%, rgb(36 42 48 / 0.95), #0b0c0e 85%)" }} />
      <Words text="Design together." t={t} start={M.together + 0.05} end={M.timeline - 0.35} x={96} y={392} size={100} width={600} lineHeight={0.98}
        style={{ ...font.display(800, 112), letterSpacing: "-0.02em" }} color={C.paper} stagger={0.09} dur={0.9} />
      {saveOut < 1 ? (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - saveOut, transform: `scale(${lerp(1, 0.94, saveOut)})`, transformOrigin: "1260px 540px" }}>
          <Cap src={cap("h01-save-dialog")} crop={SAVE} box={SAVE_BOX} radius={18} shadow />
          <Caption text="The note writes itself from the change list" t={t} start={M.together + 0.6} end={M.saveClick} x={722} y={958} />
        </div>
      ) : null}
      {flyP > 0 && flyP < 1 ? (
        <Img src={plateFrame("turn-chapanV2", 120)} box={[lerp(1260, v2Card[0], flyP) - flyH * 0.38, lerp(560, v2Card[1], flyP) - flyH / 2, flyH * 0.76, flyH]}
          style={{ opacity: 1 - ease.in(progress(flyP, 0.85, 1)) }} />
      ) : null}
      {tlIn > 0 && tlOut < 1 ? (
        <div style={{ position: "absolute", inset: 0, opacity: tlIn * (1 - tlOut) }}>
          <Cap src={cap("h02-saved-v2")} crop={TL} box={TL_BOX} radius={18} shadow />
          <Caption text="V1 → V2 · each version keeps its author and its reason" t={t} start={M.timeline + 0.2} end={M.compare} x={64} y={60} />
        </div>
      ) : null}
      {cmpIn > 0 && cmpOut < 1 ? (
        <div style={{ position: "absolute", inset: 0, opacity: cmpIn * (1 - cmpOut) }}>
          <Cap src={t < M.compare + 0.5 ? cap("i02-compare") : seqFrame("i05-split-drag", sweepF)} crop={cmpCrop} box={STAGE} />
          <Caption text="Compare V1 → V2 · what changed, who changed it, why" t={t} start={M.compare + 0.6} end={M.request - 0.2} x={64} y={1020} color={C.ink2} />
        </div>
      ) : null}
      {reqIn > 0 && reqOut < 1 ? (
        <div style={{ position: "absolute", inset: 0, opacity: reqIn * (1 - reqOut), transformOrigin: "900px 540px",
          transform: `translate3d(0, ${(1 - reqIn) * 40}px, 0) scale(${lerp(1, 1.05, progress(t, M.request, M.review))})` }}>
          <Cap src={cap("j01-request-dialog")} crop={REQ} box={REQ_BOX} radius={18} shadow />
          <Caption text="Request review · the collection's invited art director" t={t} start={M.request + 0.3} end={M.review} x={562} y={846} />
        </div>
      ) : null}
      {revIn > 0 ? (
        <div style={{ position: "absolute", inset: 0, opacity: revIn, transformOrigin: "1500px 380px", transform: `scale(${lerp(1, 1.07, ease.inOut(progress(t, M.review + 0.5, M.approveClick + 0.3)))})` }}>
          <div style={{ position: "absolute", inset: 0, transform: `translate3d(${(1 - revIn) * -50}px,0,0)` }}>
            <Cap src={cap("k01-review")} crop={CMP_L} box={CMP_L_BOX} radius={18} shadow />
          </div>
          <div style={{ position: "absolute", inset: 0, transform: `translate3d(${(1 - revIn) * 50}px,0,0)` }}>
            <Cap src={cap(t < M.approveClick - 0.3 ? "k02-decision" : "k03-approve-hover")} crop={DEC} box={DEC_BOX} radius={18} shadow>
              {typed < 1 ? (
                <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", clipPath: `inset(0 0 0 ${typed * 100}%)` }}>
                  <Img src={cap("k01-review")} box={[-1020 * 1.7, -110 * 1.7, 1440 * 1.7, 900 * 1.7]} style={{ position: "absolute" }} />
                </div>
              ) : null}
            </Cap>
          </div>
          <Caption text="The art director reviews V1 → V2 and approves" t={t} start={M.review + 0.4} end={M.approved} x={72} y={884} color={C.ink2} />
        </div>
      ) : null}
      <Pointer t={t} visible={[M.together + 0.6, M.approveClick + 0.5]} clicks={[M.saveClick, M.requestClick, M.approveClick]} keys={[
        { t: M.together + 0.6, x: 1600, y: 980 },
        { t: M.saveClick - 0.12, x: saveBtn[0], y: saveBtn[1] },
        { t: M.timeline + 0.4, x: saveBtn[0] + 60, y: saveBtn[1] + 120 },
        { t: M.requestClick - 0.12, x: reqBtn[0], y: reqBtn[1] },
        { t: M.review + 0.5, x: reqBtn[0] + 200, y: reqBtn[1] + 100 },
        { t: M.approveClick - 0.12, x: approve[0], y: approve[1] },
        { t: M.approveClick + 0.5, x: approve[0] + 30, y: approve[1] + 40 },
      ]} />
    </Layer>
  );
}

/* ------------------------------------------------------------------ S7 · turn creativity into experience */

const EVID: Rect = [1020, 110, 400, 560];
const EVID_BOX: Rect = [1010, 60, 686, 960];
/** The new verified item as a macro strip: the piece, "approved by" and the art director's words, the skills it counts for. */
const EVIDENCE_ROW: Rect = [250, 612, 1040, 240];

export function S7Experience({ t }: SceneProps) {
  if (t < M.approved - 0.3 || t > M.finale + 0.3) return null;
  const inP = ease.out(progress(t, M.approved - 0.2, M.approved + 0.3));
  const evidOut = ease.inOut(progress(t, M.folio - 0.3, M.folio + 0.1));
  const folioIn = ease.out(progress(t, M.folio - 0.15, M.folio + 0.35));
  const scrollF = clamp(Math.round(progress(t, M.evidence - 0.9, M.evidence + 0.3) * 89), 0, 89);
  const folioSrc = t < M.evidence - 0.9 ? cap("l01-folio-top") : t < M.evidence + 0.35 ? seqFrame("l02-folio-scroll", scrollF) : cap("l03-folio-evidence");
  const folioCrop = t < M.evidence + 0.35
    ? rectAt(t, [M.folio, M.evidence - 0.9], [FULL, [60, 70, 1300, 731]], ease.inOut)
    : rectAt(t, [M.evidence + 0.35, M.skills + 0.6], [FULL, EVIDENCE_ROW], ease.inOut);
  const morph = ease.inOut(progress(t, M.mobile - 0.25, M.mobile + 0.6));
  const exit = ease.in(progress(t, M.finale - 0.45, M.finale + 0.05));
  // center phone screen: where the desktop lands
  const phoneBox: Rect = [960 - 199, 110, 398, 862];
  const screen: Rect = [phoneBox[0] + 11, phoneBox[1] + 11, phoneBox[2] - 22, phoneBox[3] - 22];
  const deskBox: Rect = [lerp(0, screen[0], morph), lerp(0, screen[1], morph), lerp(1920, screen[2], morph), lerp(1080, screen[3], morph)];
  const sideIn = (d: number) => spring(t - (at(45) + d), { stiffness: 120, damping: 18 });
  const orbitP = progress(t, at(45, 1), M.finale);
  const scrollP = progress(t, at(45, 2), M.finale);
  const PH: Rect = [0, 0, PHONE.w, PHONE.h];
  return (
    <Layer z={24} style={{ opacity: inP * (1 - exit), transform: `translate3d(0, ${-exit * 90}px, 0)` }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 60% at 50% 50%, rgb(34 40 46 / 0.95), #0b0c0e 85%)" }} />
      {evidOut < 1 ? (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - evidOut, transformOrigin: "1350px 420px", transform: `scale(${lerp(1, 1.06, progress(t, M.approved, M.folio))})` }}>
          <Cap src={cap("k05-approved-clean")} crop={EVID} box={EVID_BOX} radius={18} shadow>
            <Sweep p={progress(t, M.approved + 0.3, M.approved + 1.5)} opacity={0.25} width={0.16} />
          </Cap>
          <Caption text="Recorded evidence · for the authors of V2" t={t} start={M.approved + 0.4} end={M.folio} x={1012} y={1030} />
        </div>
      ) : null}
      <Words text="Turn creativity into experience." t={t} start={M.approved + 0.05} end={M.folio + 0.2} x={96} y={330} size={92} width={880} lineHeight={0.98}
        style={{ ...font.display(800, 112), letterSpacing: "-0.02em" }} color={C.paper} stagger={0.07} dur={0.7} />
      {folioIn > 0 ? (
        <div style={{ position: "absolute", inset: 0, opacity: folioIn }}>
          {morph < 1 ? (
            <div style={{ position: "absolute", inset: 0, opacity: 1 - ease.in(progress(morph, 0.55, 1)) }}>
              <Cap src={folioSrc} crop={folioCrop} box={deskBox} radius={lerp(0, 46, morph)} />
            </div>
          ) : null}
          <Caption text="The portfolio shows verified work · quoted from the approval" t={t} start={M.evidence + 0.5} end={M.mobile - 0.2} x={64} y={40} color={C.ink2} />
        </div>
      ) : null}
      {morph > 0 ? (
        <div style={{ position: "absolute", inset: 0, perspective: 2200 }}>
          <div style={{ position: "absolute", inset: 0, opacity: ease.out(progress(morph, 0.4, 1)) }}>
            <Phone box={phoneBox}>
              <SeqCap src={(i) => seqFrame("p09-phone-folio-scroll", i)} total={240} p={scrollP} crop={PH} box={[0, 0, screen[2], screen[3]]} layout={PHONE} />
            </Phone>
          </div>
          {[{ d: 0, x: 960 - 199 - 420, rot: 14, src: (_: number) => cap("p03-phone-fabric"), total: 1 }, { d: BEAT, x: 960 + 199 + 40, rot: -14, src: (i: number) => seqFrame("p08-phone-orbit-clean", i), total: 90 }].map((p, i) => {
            const s = sideIn(p.d);
            const box: Rect = [p.x, 160, 362, 784];
            return (
              <div key={i} style={{ position: "absolute", inset: 0, opacity: clamp(s * 1.3), transformOrigin: `${p.x + 181}px 552px`,
                transform: `translate3d(${(1 - s) * (i === 0 ? -160 : 160)}px, 0, 0) rotateY(${p.rot}deg)` }}>
                <Phone box={box}>
                  <SeqCap src={p.src} total={p.total} p={orbitP} crop={PH} box={[0, 0, box[2] - 20, box[3] - 20]} layout={PHONE} />
                </Phone>
              </div>
            );
          })}
          <Caption text="The same product on a phone · builder · studio · portfolio" t={t} start={at(45, 1)} end={at(47, 3)} x={960} y={1010} align="center" color={C.ink2} />
        </div>
      ) : null}
    </Layer>
  );
}

/* ------------------------------------------------------------------ S8 · the collection, the brand */

const LINEUP = [
  { key: "hoodieV1", x: 312 },
  { key: "jacketV1", x: 636 },
  { key: "chapanV2", x: 960 },
  { key: "coatV1", x: 1284 },
  { key: "vestV1", x: 1608 },
];

export function S8Finale({ t }: SceneProps) {
  if (t < M.finale - 0.4) return null;
  const pp = progress(t, M.finale - 0.3, DURATION);
  const dim = ease.inOut(progress(t, M.wordmark - 0.25, M.wordmark + 0.55));
  const markIn = ease.editorial(progress(t, M.wordmark, M.wordmark + 1.0));
  const black = ease.inOut(progress(t, DURATION - 0.6, DURATION - 0.02));
  const flash = 1 - ease.out(progress(t, M.finale, M.finale + 0.6));
  const plateH = 900, plateW = (820 / 1080) * plateH;
  return (
    <Layer z={30}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 70% 55% at 50% 62%, rgb(46 54 62 / 0.95), #0b0c0e 82%)",
        opacity: ease.out(progress(t, M.finale - 0.4, M.finale)) }} />
      <div style={{ position: "absolute", inset: 0, opacity: 1 - dim * 0.82, filter: dim > 0 ? `blur(${dim * 6}px)` : undefined, transform: `scale(${lerp(1, 0.96, dim)})`, transformOrigin: "960px 560px" }}>
        {LINEUP.map((p, i) => {
          const order = Math.abs(i - 2);
          const s = spring(t - (M.finale + order * BEAT * 0.5), { stiffness: 120, damping: 17 });
          const scale = p.key === "chapanV2" ? 1.06 : 1;
          return (
            <div key={p.key} style={{ position: "absolute", inset: 0, opacity: clamp(s * 1.3), transform: `translate3d(0, ${(1 - s) * 120}px, 0)` }}>
              <PlateBlend id={`turn-${p.key}`} total={240} p={pp} box={[p.x - (plateW * scale) / 2, 150 - (scale - 1) * plateH, plateW * scale, plateH * scale]} />
            </div>
          );
        })}
        <Sweep p={progress(t, M.finale + 0.1, M.finale + 1.6)} opacity={0.28} width={0.2} />
      </div>
      {flash > 0 ? <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", background: `radial-gradient(ellipse 50% 50% at 50% 50%, rgb(255 250 240 / ${0.35 * flash}), transparent 70%)` }} /> : null}
      <Caption text="URBAN HERITAGE · demo collection · five pieces made in ATELIER 3D" t={t} start={M.finale + 0.4} end={M.wordmark} x={960} y={84} align="center" color={C.ink2} />
      <Words text="Create. Collaborate. Prove." t={t} start={M.create} end={M.wordmark + 0.3} x={960} y={872} size={92} align="center" width={1800}
        style={{ ...font.display(800, 112), letterSpacing: "-0.02em" }} color={C.paper} stagger={BEAT} dur={0.55} exitStagger={0.04} />
      <div style={{ position: "absolute", left: (1920 - 1035) / 2, top: 372, width: 1035, height: 142, overflow: "hidden", color: C.paper }}>
        <div style={{ transform: `translate3d(0, ${(1 - markIn) * 112}%, 0)` }}>
          <Wordmark height={140} master="large" decorative />
        </div>
      </div>
      <Words text="GitHub for Fashion." t={t} start={M.wordmark + 0.45} x={960} y={566} size={46} align="center" width={1200} style={font.text(500)} color={C.ink2} stagger={0.08} />
      <Caption text="newsworthy-cosmological-song.ngrok-free.dev" t={t} start={M.wordmark + 0.9} end={DURATION + 1} x={960} y={652} align="center" color={C.ink2} size={21} upper={false} />
      <Caption text="Product footage captured from the running build · demo personas · garments built by the parametric engine (one base size, procedural folds)"
        t={t} start={M.honesty} end={DURATION + 1} x={960} y={1004} align="center" size={14} />
      <Vignette strength={0.5} />
      {black > 0 ? <div style={{ position: "absolute", inset: 0, background: "#000", opacity: black }} /> : null}
    </Layer>
  );
}
