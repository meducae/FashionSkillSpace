"use client";
/**
 * Scenes 1–3 of the launch film: brand → "Start with an idea." → the chapan's technical flat takes shape and becomes
 * the 3D garment on the drop. Pictures: engine plates (film/plates), real captures (film/captures/ui), the product's
 * own flat (FlatSvg). Times come from lib/timeline (the music's bars).
 */
import type { GarmentSpec } from "@/contracts/garment";
import { Wordmark } from "@/icons/wordmark";
import { BEAT, M } from "../lib/timeline";
import { clamp, ease, interpolate, lerp, progress, spring } from "../lib/motion";
import { C, Cap, Caption, Layer, PlateBlend, Pointer, Sweep, Vignette, WhipFilter, Words, cap, font, mapPoint, rectAt, type Rect } from "../lib/ui";
import { Flat, FlatLines, regionBox, regionLook, regionPath, type FlatPlacement } from "../lib/flat";
import type { SceneProps } from "./types";

/* ------------------------------------------------------------------ S1 · brand (bars 4–8) */

export function S1Brand({ t }: SceneProps) {
  if (t > M.idea + 0.3) return null;
  const whip = ease.whip(progress(t, M.idea - 0.24, M.idea + 0.1));
  const pp = clamp(t / (M.idea + 0.3));
  const fadeIn = ease.out(progress(t, 0.04, 1.7));
  const scale = lerp(1.12, 1.0, ease.out(progress(t, 0, M.idea)));
  const bright = lerp(0.3, 0.46, ease.inOut(progress(t, 0.2, 3.4))) + 0.1 * ease.inOut(progress(t, M.deserve - 0.3, M.deserve + 0.8));
  const logoIn = ease.editorial(progress(t, M.logo - 0.05, M.logo + 0.7));
  const logoOut = ease.in(progress(t, M.deserve - 0.25, M.deserve + 0.15));
  return (
    <Layer z={10} style={{ transform: `translate3d(${-whip * 700}px,0,0)`, opacity: 1 - whip, filter: whip > 0 ? "url(#whip1)" : undefined }}>
      <WhipFilter id="whip1" amount={whip * 60} />
      <div style={{ position: "absolute", inset: 0, background: "#000" }} />
      <div style={{ position: "absolute", inset: 0, opacity: fadeIn, transform: `scale(${scale})`, filter: `brightness(${bright}) saturate(1.05)` }}>
        <PlateBlend id="macro" total={260} p={pp} box={[0, 0, 1920, 1080]} />
        <Sweep p={progress(t, 0.5, 3.6)} opacity={0.3} width={0.22} />
      </div>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgb(0 0 0 / 0.35), rgb(0 0 0 / 0.1) 40%, rgb(0 0 0 / 0.55))" }} />
      <Vignette strength={0.75} />
      {/* the official wordmark (outlined from the brand fonts, atelier-identity), rising out of a mask */}
      <div style={{ position: "absolute", left: (1920 - 1035) / 2, top: 392, width: 1035, height: 142, overflow: "hidden", color: C.paper }}>
        <div style={{ transform: `translate3d(0, ${(1 - logoIn) * 112 - logoOut * 112}%, 0)` }}>
          <Wordmark height={140} master="large" decorative />
        </div>
      </div>
      <Words text="GitHub for Fashion." t={t} start={M.tagline} end={M.deserve - 0.25} x={960} y={584} size={44} align="center" width={1200}
        style={font.text(500)} color={C.ink2} stagger={0.06} dur={0.55} />
      <Words text="Creativity deserves more." t={t} start={M.deserve} x={960} y={455} size={124} align="center" width={1800}
        style={{ ...font.display(800, 112), letterSpacing: "-0.02em" }} color={C.paper} stagger={0.07} dur={0.6} />
    </Layer>
  );
}

/* ------------------------------------------------------------------ S2 · start with an idea (bars 8–10) */

const MENU: Rect = [940, 6, 400, 292];
const MENU_BOX: Rect = [1080, 236, 640, 467];
const FULL: Rect = [0, 45, 1440, 810];
const TILES: Rect = [516, 300, 924, 520];

export function S2Idea({ t }: SceneProps) {
  if (t < M.idea - 0.3 || t > M.flat + 0.6) return null;
  const inX = 1 - ease.whip(progress(t, M.idea - 0.2, M.idea + 0.25));
  const menuIn = spring(t - (M.idea + 0.05), { stiffness: 140, damping: 20 });
  const menuRot = lerp(-16, 0, ease.out(progress(t, M.idea + 0.05, M.menuClick - 0.3)));
  const zoomThrough = ease.inOut(progress(t, M.types - 0.25, M.types + 0.35));
  // the builder: full frame, then a push towards the type tiles, then a pull back to the chosen chapan in 3D
  const crop = rectAt(t, [M.types, M.chapanHover - 0.1, M.chapanClick + 0.15, M.flat - 0.1], [FULL, TILES, TILES, FULL], [ease.out, ease.inOut, ease.inOut]);
  const builderSrc = t < M.chapanHover ? cap("a02-types") : t < M.chapanClick ? cap("a03-types-hover-chapan") : cap("a04-chapan-picked");
  const box: Rect = [0, 0, 1920, 1080];
  const builderIn = ease.out(progress(t, M.types - 0.2, M.types + 0.3));
  const builderOut = ease.inOut(progress(t, M.flat - 0.3, M.flat + 0.3));
  const chopon = mapPoint([1318, 742], crop, box);
  const menuItem = mapPoint([1050, 76], MENU, MENU_BOX);
  return (
    <Layer z={12}>
      <div style={{ position: "absolute", inset: 0, background: C.bg, opacity: 1 - builderOut }} />
      {/* menu part */}
      <div style={{ position: "absolute", inset: 0, transform: `translate3d(${inX * 900}px,0,0)`, opacity: 1 - zoomThrough }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 50% 60% at 72% 45%, rgb(58 72 86 / 0.35), transparent 70%)" }} />
        <Words text="Start with an idea." t={t} start={M.idea + 0.02} x={140} y={392} size={110} width={900} style={{ ...font.display(800, 112), letterSpacing: "-0.02em" }} color={C.paper} stagger={0.05} dur={0.55} />
        <div style={{ position: "absolute", inset: 0, perspective: 1800 }}>
          <div style={{ position: "absolute", inset: 0, transformOrigin: "1400px 470px",
            transform: `translate3d(${(1 - menuIn) * 220}px,0,0) rotateY(${menuRot}deg) scale(${1 + zoomThrough * 0.35})`, opacity: clamp(menuIn * 1.4) }}>
            <Cap src={cap("a01-create-menu")} crop={MENU} box={MENU_BOX} radius={18} shadow />
          </div>
        </div>
        <Caption text="Create a design · use a template · import 3D" t={t} start={M.idea + 0.6} end={M.types} x={142} y={640} />
      </div>
      {/* the builder's type picker */}
      <div style={{ position: "absolute", inset: 0, opacity: builderIn * (1 - builderOut), transform: `scale(${lerp(1.12, 1, builderIn)})` }}>
        <Cap src={builderSrc} crop={crop} box={box} />
        <Caption text="Start from a garment type · no 3D model needed" t={t} start={M.types + 0.3} end={M.chapanClick + 0.6} x={64} y={1016} color={C.ink2} />
      </div>
      <Pointer t={t} visible={[M.idea + 0.35, M.flat - 0.35]} clicks={[M.menuClick, M.chapanClick]} keys={[
        { t: M.idea + 0.35, x: 1620, y: 980 },
        { t: M.menuClick - 0.12, x: menuItem[0], y: menuItem[1] },
        { t: M.types + 0.1, x: menuItem[0], y: menuItem[1] },
        { t: M.types + 0.5, x: 1500, y: 880 },
        { t: M.chapanHover, x: chopon[0], y: chopon[1] },
        { t: M.chapanClick + 0.6, x: chopon[0] + 30, y: chopon[1] + 20 },
      ]} />
    </Layer>
  );
}

/* ------------------------------------------------------------------ S3 · give it form (bars 10–16) */

type Reg = { left: number; top: number; right: number; bottom: number };

/** The flat placed so its body lands exactly on the 3D body of the reveal plate's first frame. */
function registered(spec: GarmentSpec, reg: Reg): FlatPlacement {
  const b = regionBox(spec, "body")!;
  const s = (reg.bottom - reg.top) / b[3];
  return { s, ox: (reg.left + reg.right) / 2 - (b[0] + b[2] / 2) * s, oy: reg.top - b[1] * s };
}

const NECK: Rect = [860, 250, 280, 175];
const NECK_BOX: Rect = [1412, 318, 448, 280];
const LEN: Rect = [860, 262, 560, 100];
const LEN_BOX: Rect = [44, 566, 640, 114];
const FAB: Rect = [1060, 268, 345, 160];
const FAB_BOX: Rect = [1420, 560, 440, 204];
const TRIM: Rect = [1120, 190, 300, 360];
const TRIM_BOX: Rect = [86, 290, 420, 504];
const SAVE_TOP: Rect = [860, 70, 560, 300];
const SAVE_TOP_BOX: Rect = [1412, 196, 480, 257];
const SAVE_BTN: Rect = [1190, 840, 230, 70];
const SAVE_BTN_BOX: Rect = [1430, 742, 440, 134];

/** A floating UI card: in with a spring at `a`, out at `b`. */
function Card({ t, a, b, children }: { t: number; a: number; b: number; children: React.ReactNode }) {
  if (t < a - 0.05 || t > b + 0.4) return null;
  const s = spring(t - a, { stiffness: 160, damping: 19 });
  const o = 1 - ease.in(progress(t, b, b + 0.3));
  return <div style={{ position: "absolute", inset: 0, opacity: clamp(s * 1.3) * o, transform: `translate3d(0, ${(1 - s) * 40 + (1 - o) * -24}px, 0) scale(${0.94 + 0.06 * s})` }}>{children}</div>;
}

export function S3Form({ t, data }: SceneProps) {
  if (t < M.flat - 0.4 || t > M.drop + 0.3) return null;
  const v1 = data.designs.chapanV1.state.garment!;
  const reg = data.reveal.registration.bodyScreenCss as Reg;
  const lenNow = Math.round(interpolate(t, [M.lengthDragStart + 0.1, M.lengthDragEnd - 0.08], [115, v1.body.length], ease.inOut));
  const spec: GarmentSpec = {
    ...v1,
    neckline: t < M.collarClick ? "collarless" : v1.neckline,
    body: { ...v1.body, length: lenNow },
  };
  // placement: a calm stage size while shaping, then exactly the reveal's registration on the last beat before the drop
  const fin = registered(v1, reg);
  const work: FlatPlacement = { s: 7.6, ox: fin.ox, oy: 1036 - (regionBox(spec, "body")![1] + 115) * 7.6 };
  const k = ease.inOut(progress(t, M.drop - 2 * BEAT, M.drop - 0.12));
  const place: FlatPlacement = { s: lerp(work.s, fin.s, k), ox: lerp(work.ox, fin.ox, k), oy: lerp(work.oy, fin.oy, k) };
  // looks: toile → adras on the whole garment → the saved V1 look (teal edge trim)
  const fabrics = data.fabrics;
  const adrasAll = regionLook({ "p0-body": { material: "adras-madder-saffron" }, "p1-sleeves": { material: "adras-madder-saffron" }, "p2-collar": { material: "adras-madder-saffron" }, "p3-trim": { material: "adras-madder-saffron" } }, fabrics);
  const v1Look = regionLook(data.designs.chapanV1.state.parts, fabrics);
  const lineP = progress(t, M.flat - 0.4, M.flat + 0.5);
  const toile = ease.inOut(progress(t, M.flat + 0.1, M.flat + 0.75));
  const linesOut = 1 - ease.inOut(progress(t, M.flat + 0.55, M.flat + 1.05));
  const fly = progress(t, M.fabricClick + 0.02, M.fabricClick + 0.42);
  const adrasR = ease.out(progress(t, M.fabricClick + 0.38, M.fabricClick + 0.95));
  const tealIn = ease.inOut(progress(t, M.trimClick + 0.05, M.trimClick + 0.35));
  const dropOut = 1 - ease.inOut(progress(t, M.drop + 0.02, M.drop + 0.16));
  const sceneIn = ease.out(progress(t, M.flat - 0.45, M.flat - 0.05));
  // the adras swatch flies from the rail to the chest of the flat
  const sw0 = mapPoint([1100, 340], FAB, FAB_BOX);
  const chest = [place.ox + 0 * place.s, place.oy + (regionBox(spec, "body")![1] + 32) * place.s] as const;
  const flyX = lerp(sw0[0], chest[0], ease.inOut(fly)), flyY = lerp(sw0[1], chest[1], ease.inOut(fly)) - Math.sin(Math.PI * fly) * 120;
  const pulse = (c: number) => Math.max(0, 1 - Math.abs(t - c - 0.2) / 0.35);
  const neckPulse = pulse(M.collarClick), trimPulse = pulse(M.trimClick);
  const collarD = regionPath(spec, "collar"), trimD = regionPath(spec, "trim");
  const [vx, vy, vw, vh] = (() => { const b = regionBox(spec, "body")!; return [b[0] - 30, b[1] - 12, b[2] + 60, b[3] + 24]; })();
  const neckKnob = mapPoint([1034, 340], NECK, NECK_BOX);
  const knobA = mapPoint([1253, 304], LEN, LEN_BOX), knobB = mapPoint([1025, 304], LEN, LEN_BOX);
  const teal = mapPoint([1328, 524], TRIM, TRIM_BOX), jiyak = mapPoint([1294, 217], TRIM, TRIM_BOX);
  const btn = mapPoint([1307, 874], SAVE_BTN, SAVE_BTN_BOX);
  const cardsOut = M.drop - 0.5;
  const label = (text: string, x: number, y: number, tx: number, ty: number, i: number) => {
    const o = Math.min(ease.out(progress(t, M.anatomy + i * 0.12, M.anatomy + i * 0.12 + 0.3)), 1 - ease.inOut(progress(t, M.collarClick - 0.45, M.collarClick - 0.15)));
    if (o <= 0) return null;
    return (
      <g key={text} opacity={o}>
        <line x1={x} y1={y} x2={tx} y2={ty} stroke="rgb(236 238 240 / 0.6)" strokeWidth={1.2} />
        <circle cx={x} cy={y} r={4} fill={C.paper} />
        <text x={tx + (tx < x ? -10 : 10)} y={ty + 5} fill="rgb(236 238 240 / 0.85)" fontSize={15} textAnchor={tx < x ? "end" : "start"}
          style={{ ...font.mono(400), letterSpacing: "0.1em" }}>{text}</text>
      </g>
    );
  };
  const bodyB = regionBox(spec, "body")!, sleeveB = regionBox(spec, "sleeves"), trimB = regionBox(spec, "trim");
  const P = (x: number, y: number) => [place.ox + x * place.s, place.oy + y * place.s] as const;
  const bodyPt = P(bodyB[0] + bodyB[2] * 0.3, bodyB[1] + bodyB[3] * 0.42);
  const sleevePt = sleeveB ? P(sleeveB[0] + sleeveB[2] * 0.92, sleeveB[1] + sleeveB[3] * 0.55) : null;
  const trimPt = trimB ? P(trimB[0] + trimB[2] * 0.6, trimB[1] + trimB[3] * 0.985) : null;
  return (
    <Layer z={14} style={{ opacity: sceneIn }}>
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 46% 62% at 50% 50%, rgb(42 48 56 / 0.9), ${"#0b0c0e"} 78%)` }} />
      <Caption text="Technical flat · front · drawn from the garment spec" t={t} start={M.flat + 0.3} end={M.drop - 0.3} x={64} y={60} />
      {/* the product's flat: lines draw on, then the real FlatSvg (toile → adras → V1 look) */}
      <div style={{ position: "absolute", inset: 0, opacity: dropOut }}>
        <Flat spec={spec} place={place} style={{ opacity: toile }} />
        {adrasR > 0 ? (
          <div style={{ position: "absolute", inset: 0, clipPath: `circle(${adrasR * 1400}px at ${chest[0]}px ${chest[1]}px)` }}>
            <Flat spec={spec} place={place} look={adrasAll} />
          </div>
        ) : null}
        {tealIn > 0 ? <div style={{ position: "absolute", inset: 0, opacity: tealIn }}><Flat spec={spec} place={place} look={v1Look} /></div> : null}
        <FlatLines spec={spec} place={place} p={lineP} style={{ opacity: linesOut }} />
        <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} style={{ position: "absolute", left: place.ox + vx * place.s, top: place.oy + vy * place.s, width: vw * place.s, height: vh * place.s, overflow: "visible" }}>
          {collarD && neckPulse > 0 ? <path d={collarD} fill="none" stroke="var(--a-accent)" strokeWidth={4 / place.s} opacity={neckPulse} /> : null}
          {trimD && trimPulse > 0 ? <path d={trimD} fill="none" stroke="var(--a-accent)" strokeWidth={4 / place.s} opacity={trimPulse} /> : null}
        </svg>
        <Sweep p={progress(t, M.drop - 0.75, M.drop + 0.05)} opacity={0.55} width={0.14} blend="overlay" />
      </div>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {label("BODY", bodyPt[0], bodyPt[1], bodyPt[0] - 280, bodyPt[1] - 40, 0)}
        {sleevePt ? label("SLEEVE", sleevePt[0], sleevePt[1], sleevePt[0] + 170, sleevePt[1] - 60, 1) : null}
        {trimPt ? label("EDGE TRIM", trimPt[0], trimPt[1], trimPt[0] + 300, trimPt[1] - 10, 2) : null}
      </svg>
      {/* the real controls, as floating cards */}
      <Card t={t} a={M.collarClick - 0.7} b={M.lengthDragStart + 0.1}>
        <Cap src={cap(t < M.collarClick ? "b04-neckline-options" : "b05-neckline-stand")} crop={NECK} box={NECK_BOX} radius={16} shadow />
      </Card>
      <Card t={t} a={M.lengthDragStart - 0.45} b={M.fabricClick - 0.2}>
        <Cap src={cap(t < M.lengthDragEnd - 0.05 ? "b07-body-options" : "b08-length-knee")} crop={LEN} box={LEN_BOX} radius={16} shadow />
      </Card>
      <Card t={t} a={M.fabricClick - 0.75} b={M.trimClick - 0.25}>
        <Cap src={cap(t < M.fabricClick ? "c06-rail-adras-hover" : "c07-rail-adras-selected")} crop={FAB} box={FAB_BOX} radius={16} shadow />
      </Card>
      <Card t={t} a={M.trimClick - 0.7} b={M.saveStep}>
        <Cap src={cap(t < M.trimClick ? "c03-trim-selected" : "c04-trim-teal")} crop={TRIM} box={TRIM_BOX} radius={16} shadow />
      </Card>
      <Card t={t} a={M.saveStep - 0.1} b={cardsOut}>
        <Cap src={cap("d01-save-step")} crop={SAVE_TOP} box={SAVE_TOP_BOX} radius={16} shadow />
      </Card>
      <Card t={t} a={M.saveStep + 0.25} b={cardsOut}>
        <Cap src={cap(t < M.createClick - 0.3 ? "d01-save-step" : "d02-create-hover")} crop={SAVE_BTN} box={SAVE_BTN_BOX} radius={16} shadow />
      </Card>
      {fly > 0 && fly < 1 ? (
        <div style={{ position: "absolute", left: flyX - 34, top: flyY - 34, width: 68, height: 68, borderRadius: "50%", overflow: "hidden",
          boxShadow: "0 12px 30px rgb(0 0 0 / 0.5)", transform: `scale(${lerp(1, 0.6, fly)})`, opacity: 1 - ease.in(progress(fly, 0.8, 1)) }}>
          <img src="/library/materials/adras-madder-saffron/thumbnail.webp" alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      ) : null}
      <Caption text={`Chapan · ${spec.neckline === "stand" ? "stand collar" : "collarless"} · ${spec.body.length} cm`} t={t} start={M.anatomy} end={M.drop - 0.1} x={64} y={1016} color={C.ink2} />
      <Pointer t={t} visible={[M.anatomy + 0.6, M.drop - 0.25]} clicks={[M.collarClick, M.lengthDragStart, M.fabricClick, M.trimClick, M.createClick]} keys={[
        { t: M.anatomy + 0.6, x: 1700, y: 900 },
        { t: M.collarClick - 0.1, x: neckKnob[0], y: neckKnob[1] },
        { t: M.lengthDragStart - 0.15, x: knobA[0], y: knobA[1] },
        { t: M.lengthDragStart + 0.1, x: knobA[0], y: knobA[1] },
        { t: M.lengthDragEnd - 0.08, x: knobB[0], y: knobB[1] },
        { t: M.fabricClick - 0.12, x: sw0[0], y: sw0[1] },
        { t: M.trimClick - 0.5, x: jiyak[0], y: jiyak[1] },
        { t: M.trimClick - 0.1, x: teal[0], y: teal[1] },
        { t: M.createClick - 0.12, x: btn[0], y: btn[1] },
        { t: M.drop, x: btn[0] + 10, y: btn[1] + 8 },
      ]} />
    </Layer>
  );
}
