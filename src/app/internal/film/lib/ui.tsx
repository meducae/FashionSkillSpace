"use client";
/**
 * Layer primitives of the launch film (atelier-film, D-film-1). Pictures are REAL: crops of fresh captures of the
 * product (film/captures/ui, 1440×900 CSS at 2×; phone 390×844 at 3×) and frames of engine plates (film/plates). This
 * file only adds the presentation layer: framing, motion, type, a choreographed pointer, grain and light.
 */
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { ease, hash, interpolate, progress, type Ease } from "./motion";

export type Rect = readonly [number, number, number, number];
export const W = 1920, H = 1080;
export const DESK = { w: 1440, h: 900 } as const;
export const PHONE = { w: 390, h: 844 } as const;

const A = "/internal/film/asset";
export const cap = (name: string) => `${A}/captures/ui/${name}.png`;
export const seqFrame = (name: string, i: number) => `${A}/captures/ui/${name}/${String(i).padStart(4, "0")}.jpg`;
export const plateFrame = (id: string, i: number) => `${A}/plates/${id}/${String(i).padStart(4, "0")}.webp`;

export const font = {
  display: (weight = 800, stretch = 118): CSSProperties => ({ fontFamily: "var(--ff-display)", fontWeight: weight, fontStretch: `${stretch}%` }),
  text: (weight = 500): CSSProperties => ({ fontFamily: "var(--ff-text)", fontWeight: weight }),
  mono: (weight = 400): CSSProperties => ({ fontFamily: "var(--ff-mono)", fontWeight: weight }),
};

export const C = {
  bg: "var(--a-bg)",
  ink: "var(--a-ink)",
  ink2: "var(--a-ink-2)",
  ink3: "var(--a-ink-3)",
  paper: "var(--a-surface-inverse)",
  ember: "var(--a-accent)",
  glacier: "var(--a-selection)",
  ai: "var(--a-ai)",
  steel: "var(--a-steel)",
  lift: "var(--a-viewport-lift)",
};

export const SHADOW = "0 40px 120px rgb(0 0 0 / 0.55), 0 12px 32px rgb(0 0 0 / 0.35), 0 0 0 1px rgb(255 255 255 / 0.06)";

/** Interpolate a rect between keyframes (times in seconds). */
export function rectAt(t: number, times: number[], rects: Rect[], e: Ease | Ease[] = ease.inOut): Rect {
  return [0, 1, 2, 3].map((k) => interpolate(t, times, rects.map((r) => r[k]), e)) as unknown as Rect;
}

/** Where a point of a capture (its CSS px) lands on stage, for a crop drawn into a box (fit, centred). */
export function mapPoint(p: readonly [number, number], crop: Rect, box: Rect): [number, number] {
  const s = Math.min(box[2] / crop[2], box[3] / crop[3]);
  const ox = box[0] + (box[2] - crop[2] * s) / 2, oy = box[1] + (box[3] - crop[3] * s) / 2;
  return [ox + (p[0] - crop[0]) * s, oy + (p[1] - crop[1]) * s];
}

interface CapProps {
  src: string;
  crop: Rect;
  box: Rect;
  layout?: { w: number; h: number };
  radius?: number;
  shadow?: boolean | string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** A crop of a real capture (crop in the capture's CSS px) drawn into `box` (stage px), fitted and centred. */
export function Cap({ src, crop, box, layout = DESK, radius = 0, shadow = false, style, children }: CapProps) {
  const [cx, cy, cw, ch] = crop;
  const s = Math.min(box[2] / cw, box[3] / ch);
  const w = cw * s, h = ch * s;
  return (
    <div style={{ position: "absolute", left: box[0] + (box[2] - w) / 2, top: box[1] + (box[3] - h) / 2, width: w, height: h, overflow: "hidden",
      borderRadius: radius, boxShadow: shadow === true ? SHADOW : shadow || undefined, ...style }}>
      <img src={src} alt="" draggable={false} decoding="sync"
        style={{ position: "absolute", left: -cx * s, top: -cy * s, width: layout.w * s, height: layout.h * s, maxWidth: "none" }} />
      {children}
    </div>
  );
}

/**
 * Frame blending for sequences slower than the film's 60 fps: frame k at full, frame k+1 over it at the fractional
 * part. Small real steps (a 2 px drag, a 0.2° turn) then move smoothly instead of stepping.
 */
export function blend(p: number, total: number): { k: number; k2: number; a: number } {
  const f = Math.min(total - 1, Math.max(0, p * (total - 1)));
  const k = Math.floor(f);
  return { k, k2: Math.min(total - 1, k + 1), a: f - k };
}

export function SeqCap({ src, total, p, ...rest }: Omit<CapProps, "src"> & { src: (i: number) => string; total: number; p: number }) {
  const { k, k2, a } = blend(p, total);
  return (
    <>
      <Cap src={src(k)} {...rest} />
      {a > 0.02 && k2 !== k ? <Cap src={src(k2)} {...rest} style={{ ...rest.style, opacity: a, boxShadow: "none" }} shadow={false} /> : null}
    </>
  );
}

export function PlateBlend({ id, total, p, box, style }: { id: string; total: number; p: number; box: Rect; style?: CSSProperties }) {
  const { k, k2, a } = blend(p, total);
  return (
    <>
      <Img src={plateFrame(id, k)} box={box} style={style} />
      {a > 0.02 && k2 !== k ? <Img src={plateFrame(id, k2)} box={box} style={{ ...style, opacity: a * (Number(style?.opacity ?? 1)) }} /> : null}
    </>
  );
}

/** A full image (plate frame, phone capture) into a box, covering or fitting it. */
export function Img({ src, box, fit = "contain", style }: { src: string; box: Rect; fit?: "contain" | "cover"; style?: CSSProperties }) {
  return (
    <img src={src} alt="" draggable={false} decoding="sync"
      style={{ position: "absolute", left: box[0], top: box[1], width: box[2], height: box[3], objectFit: fit, maxWidth: "none", ...style }} />
  );
}

/** Masked kinetic type: words rise out of a mask on [start, …] and leave upward from `end`. */
export function Words({ text, t, start, end, x, y, size, style, stagger = 0.06, dur = 0.75, exit = 0.45, exitStagger, align = "left", width, lineHeight = 1.02, color = C.ink }: {
  text: string; t: number; start: number; end?: number; x: number; y: number; size: number; style?: CSSProperties;
  stagger?: number; dur?: number; exit?: number; exitStagger?: number; align?: "left" | "center" | "right"; width?: number; lineHeight?: number; color?: string;
}) {
  const outStagger = exitStagger ?? stagger * 0.5;
  if (t < start - 0.01 || (end !== undefined && t > end + exit + outStagger * 16)) return null;
  const words = text.split(" ");
  const left = align === "center" ? x - (width ?? 1600) / 2 : align === "right" ? x - (width ?? 1600) : x;
  const last = start + (words.length - 1) * stagger + dur;
  const full = t >= last && (end === undefined || t <= end);
  return (
    <div data-headline={text} data-full={full ? "1" : "0"} style={{ position: "absolute", left, top: y, width: width ?? 1600, textAlign: align, fontSize: size, lineHeight, color, ...style }}>
      {words.map((w, i) => {
        const p = ease.editorial(progress(t, start + i * stagger, start + i * stagger + dur));
        const q = end === undefined ? 0 : ease.in(progress(t, end + i * outStagger, end + i * outStagger + exit));
        const ty = (1 - p) * 110 - q * 110;
        // fully hidden before it enters and after it leaves (descenders could otherwise linger in the mask's padding)
        const gone = p <= 0 || q >= 1;
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", padding: "0.06em 0 0.16em", margin: "-0.06em 0 -0.16em" }}>
            <span style={{ display: "inline-block", transform: `translate3d(0, ${ty}%, 0)`, visibility: gone ? "hidden" : undefined }}>
              {w}{i < words.length - 1 ? " " : ""}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Small technical caption (mono, uppercase), fading in and out. */
export function Caption({ text, t, start, end, x, y, align = "left", color = C.ink3, size = 15, upper = true }: {
  text: string; t: number; start: number; end: number; x: number; y: number; align?: "left" | "center" | "right"; color?: string; size?: number; upper?: boolean;
}) {
  const o = Math.min(ease.out(progress(t, start, start + 0.35)), 1 - ease.inOut(progress(t, end - 0.3, end)));
  if (o <= 0) return null;
  const width = 1400;
  const left = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  return (
    <div style={{ position: "absolute", left, top: y, width, textAlign: align, ...font.mono(400), fontSize: size, letterSpacing: "0.08em",
      textTransform: upper ? "uppercase" : "none", color, opacity: o, transform: `translateY(${(1 - o) * 6}px)` }}>
      {text}
    </div>
  );
}

export interface PointerKey { t: number; x: number; y: number }

/** The pointer's position on a path of keys (eased between keys). */
export function pointerAt(t: number, keys: PointerKey[]): [number, number] {
  return [
    interpolate(t, keys.map((k) => k.t), keys.map((k) => k.x), ease.inOut),
    interpolate(t, keys.map((k) => k.t), keys.map((k) => k.y), ease.inOut),
  ];
}

/** A choreographed pointer (presentation layer): an arrow, pressed around click times, with a soft ring. */
export function Pointer({ t, keys, clicks = [], visible = [0, 1e9] }: { t: number; keys: PointerKey[]; clicks?: number[]; visible?: [number, number] }) {
  const o = Math.min(ease.out(progress(t, visible[0], visible[0] + 0.25)), 1 - ease.inOut(progress(t, visible[1] - 0.25, visible[1])));
  if (o <= 0) return null;
  const [x, y] = pointerAt(t, keys);
  let press = 0, ring = -1;
  for (const c of clicks) {
    press = Math.max(press, 1 - Math.min(1, Math.abs(t - c) / 0.12));
    if (t >= c && t < c + 0.55) ring = (t - c) / 0.55;
  }
  return (
    <div style={{ position: "absolute", left: 0, top: 0, transform: `translate3d(${x}px, ${y}px, 0)`, opacity: o, zIndex: 50, pointerEvents: "none" }}>
      {ring >= 0 ? (
        <div style={{ position: "absolute", left: -28, top: -28, width: 56, height: 56, borderRadius: "50%",
          border: `2px solid rgb(255 255 255 / ${0.55 * (1 - ring)})`, transform: `scale(${0.4 + ring * 1.1})` }} />
      ) : null}
      <svg width="30" height="36" viewBox="0 0 30 36" style={{ position: "absolute", left: -3, top: -2, transform: `scale(${1 - press * 0.16})`, transformOrigin: "3px 2px",
        filter: "drop-shadow(0 3px 6px rgb(0 0 0 / 0.45))" }}>
        <path d="M3 2 L3 27.5 L9.6 21.4 L14.2 31.8 L18.6 29.9 L14.1 19.7 L23 19.7 Z" fill="#f7f6f2" stroke="#0b0c0e" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** Film grain: one seeded noise tile, offset per frame (deterministic). */
export function Grain({ frame, opacity = 0.06 }: { frame: number; opacity?: number }) {
  const url = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const img = g.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) {
      const v = Math.floor(hash(i * 7 + 13) * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  }, []);
  const ox = Math.floor(hash(frame * 3 + 1) * 256), oy = Math.floor(hash(frame * 5 + 2) * 256);
  return <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${url})`, backgroundPosition: `${ox}px ${oy}px`, opacity, mixBlendMode: "overlay", pointerEvents: "none", zIndex: 90 }} />;
}

export function Vignette({ strength = 0.6, style }: { strength?: number; style?: CSSProperties }) {
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 80,
    background: `radial-gradient(ellipse 75% 70% at 50% 48%, transparent 55%, rgb(0 0 0 / ${strength}) 100%)`, ...style }} />;
}

/** A soft diagonal band of light crossing a layer (p: 0 → 1). */
export function Sweep({ p, opacity = 0.22, width = 0.18, angle = 104, blend = "soft-light" }: { p: number; opacity?: number; width?: number; angle?: number; blend?: CSSProperties["mixBlendMode"] }) {
  if (p <= 0 || p >= 1) return null;
  const c = -0.3 + p * 1.6;
  const a = Math.max(0, c - width), b = Math.min(1.3, c + width);
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: blend,
    background: `linear-gradient(${angle}deg, transparent ${a * 100}%, rgb(255 255 255 / ${opacity}) ${c * 100}%, transparent ${b * 100}%)` }} />;
}

/** Opacity × transform wrapper for a whole layer (scene in/out, whips). */
export function Layer({ children, style, z = 0 }: { children: ReactNode; style?: CSSProperties; z?: number }) {
  return <div style={{ position: "absolute", inset: 0, zIndex: z, ...style }}>{children}</div>;
}

/** Horizontal motion blur for whip pans (an SVG filter whose deviation is set per frame). */
export function WhipFilter({ id, amount }: { id: string; amount: number }) {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }}>
      <filter id={id} x="-20%" y="-5%" width="140%" height="110%">
        <feGaussianBlur stdDeviation={`${Math.max(0, amount)} 0`} />
      </filter>
    </svg>
  );
}

/** A phone frame (presentation only) around a real 390 px capture. */
export function Phone({ box, children, style }: { box: Rect; children: ReactNode; style?: CSSProperties }) {
  const [x, y, w, h] = box;
  const r = w * 0.135, bezel = w * 0.028;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: r, background: "#050607", boxShadow: SHADOW + ", inset 0 0 0 1.5px rgb(255 255 255 / 0.10)", ...style }}>
      <div style={{ position: "absolute", left: bezel, top: bezel, right: bezel, bottom: bezel, borderRadius: r - bezel, overflow: "hidden", background: "#000" }}>{children}</div>
    </div>
  );
}
