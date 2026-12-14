/**
 * Frame-pure motion primitives for the launch film (atelier-film, D-film-1). Every value on screen is a function of the
 * film time t (seconds = frame / FPS); nothing reads a clock. Easing curves match the ATELIER motion tokens
 * (src/styles/tokens.css: --a-ease-editorial, --a-ease-out, --a-ease-in-out).
 */

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 progress of t through [a, b]. */
export const progress = (t: number, a: number, b: number) => (b === a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));

export type Ease = (x: number) => number;

/** CSS cubic-bezier(x1, y1, x2, y2) as an easing function (Newton + bisection on x). */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sy = (u: number) => ((ay * u + by) * u + cy) * u;
  const dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(u) - x;
      if (Math.abs(e) < 1e-6) return sy(u);
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= e / d;
    }
    let lo = 0, hi = 1;
    u = x;
    for (let i = 0; i < 30; i++) {
      const v = sx(u);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return sy(u);
  };
}

export const ease = {
  linear: (x: number) => x,
  editorial: bezier(0.16, 1, 0.3, 1),
  out: bezier(0.22, 1, 0.36, 1),
  inOut: bezier(0.65, 0, 0.35, 1),
  in: bezier(0.55, 0, 1, 0.45),
  /** A quick, firm camera move (whip pans). */
  whip: bezier(0.7, 0, 0.2, 1),
  smooth: (x: number) => x * x * x * (x * (x * 6 - 15) + 10),
};

/** Map t through input stops to output stops (clamped), with one easing per segment. */
export function interpolate(t: number, input: number[], output: number[], easing: Ease | Ease[] = ease.inOut): number {
  if (t <= input[0]) return output[0];
  const last = input.length - 1;
  if (t >= input[last]) return output[last];
  let i = 0;
  while (i < last - 1 && t > input[i + 1]) i++;
  const e = Array.isArray(easing) ? easing[i] ?? ease.inOut : easing;
  return lerp(output[i], output[i + 1], e(progress(t, input[i], input[i + 1])));
}

/**
 * A damped spring from 0 to 1, released at t = 0 (closed form, so any frame can be computed on its own).
 * stiffness k, damping c, mass m as in physical springs; underdamped springs overshoot.
 */
export function spring(t: number, { stiffness = 170, damping = 26, mass = 1 } = {}): number {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

/** Deterministic hash noise in [0, 1) for integer inputs (grain offsets, tiny jitters). */
export function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** In-out window: 0 before a, ramps to 1 over [a, a+fadeIn], holds, ramps back to 0 over [b-fadeOut, b]. */
export function window01(t: number, a: number, b: number, fadeIn: number, fadeOut = fadeIn, e: Ease = ease.inOut): number {
  if (t <= a || t >= b) return 0;
  return Math.min(e(progress(t, a, a + fadeIn)), e(1 - progress(t, b - fadeOut, b)));
}
